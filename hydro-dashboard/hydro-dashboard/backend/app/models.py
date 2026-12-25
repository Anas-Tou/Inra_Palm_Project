"""Data model.

Design choice: a measurement is one row = one value of one *variable* on one
palm (experimental unit) at one time and depth.  New variables (salinity,
conductivity, pH ...) are rows in `variables`, not new columns, so the schema
does not change when the real project data arrives.
"""
from datetime import datetime

from sqlalchemy import (
    JSON, Boolean, DateTime, Float, ForeignKey, Index, Integer, String,
    UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base

ROLES = ("admin", "saisie", "lecture")          # admin / data entry / read-only
QUALITIES = ("valid", "doubtful", "removed")


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    full_name: Mapped[str] = mapped_column(String(128), default="")
    password_hash: Mapped[str] = mapped_column(String(128))
    role: Mapped[str] = mapped_column(String(16), default="lecture")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Plot(Base):
    __tablename__ = "plots"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True)
    name: Mapped[str] = mapped_column(String(128), default="")
    area_ha: Mapped[float | None] = mapped_column(Float)


class Block(Base):
    __tablename__ = "blocks"
    __table_args__ = (UniqueConstraint("plot_id", "code"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    plot_id: Mapped[int] = mapped_column(ForeignKey("plots.id"))
    code: Mapped[str] = mapped_column(String(32))


class Treatment(Base):
    __tablename__ = "treatments"
    __table_args__ = (UniqueConstraint("plot_id", "code"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    plot_id: Mapped[int] = mapped_column(ForeignKey("plots.id"))
    code: Mapped[str] = mapped_column(String(64))
    name: Mapped[str] = mapped_column(String(128), default="")
    # free-form factors, e.g. {"irrigation": "75 %", "mulch": "net"}
    factors: Mapped[dict] = mapped_column(JSON, default=dict)


class Palm(Base):
    """Experimental unit: every measurement is attached to one."""
    __tablename__ = "palms"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True)
    plot_id: Mapped[int] = mapped_column(ForeignKey("plots.id"))
    block_id: Mapped[int | None] = mapped_column(ForeignKey("blocks.id"))
    treatment_id: Mapped[int | None] = mapped_column(ForeignKey("treatments.id"))
    plot = relationship("Plot")
    block = relationship("Block")
    treatment = relationship("Treatment")


class Variable(Base):
    __tablename__ = "variables"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True)
    name: Mapped[str] = mapped_column(String(128))
    unit: Mapped[str] = mapped_column(String(32), default="")
    min_value: Mapped[float | None] = mapped_column(Float)   # plausibility range
    max_value: Mapped[float | None] = mapped_column(Float)


class Sensor(Base):
    __tablename__ = "sensors"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(64), unique=True)
    kind: Mapped[str] = mapped_column(String(64), default="")
    palm_id: Mapped[int | None] = mapped_column(ForeignKey("palms.id"))
    depth_cm: Mapped[float | None] = mapped_column(Float)


class IrrigationEvent(Base):
    __tablename__ = "irrigation_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    plot_id: Mapped[int] = mapped_column(ForeignKey("plots.id"))
    treatment_id: Mapped[int | None] = mapped_column(ForeignKey("treatments.id"))
    start_at: Mapped[datetime] = mapped_column(DateTime)
    end_at: Mapped[datetime | None] = mapped_column(DateTime)
    volume_l: Mapped[float | None] = mapped_column(Float)
    note: Mapped[str] = mapped_column(String(255), default="")


class Measurement(Base):
    __tablename__ = "measurements"
    __table_args__ = (
        # no duplicates: same palm, variable, instant and depth
        UniqueConstraint("palm_id", "variable_id", "measured_at", "depth_cm",
                         name="uq_measurement"),
        Index("ix_meas_variable_time", "variable_id", "measured_at"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    palm_id: Mapped[int] = mapped_column(ForeignKey("palms.id"))
    variable_id: Mapped[int] = mapped_column(ForeignKey("variables.id"))
    sensor_id: Mapped[int | None] = mapped_column(ForeignKey("sensors.id"))
    measured_at: Mapped[datetime] = mapped_column(DateTime)
    # NULL depth would break the unique constraint; use -1 for "not applicable"
    depth_cm: Mapped[float] = mapped_column(Float, default=-1)
    moment: Mapped[str] = mapped_column(String(32), default="")   # e.g. before, 2h, 24h
    value: Mapped[float] = mapped_column(Float)
    quality: Mapped[str] = mapped_column(String(16), default="valid")
    source: Mapped[str] = mapped_column(String(255), default="")  # file name + row
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    palm = relationship("Palm")
    variable = relationship("Variable")
