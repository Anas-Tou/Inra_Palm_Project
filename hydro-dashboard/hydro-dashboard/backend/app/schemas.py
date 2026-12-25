from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Role = Literal["admin", "saisie", "lecture"]
Quality = Literal["valid", "doubtful", "removed"]


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: Role
    is_active: bool
    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    full_name: str = ""
    password: str = Field(min_length=8, max_length=72)
    role: Role = "lecture"


class UserUpdate(BaseModel):
    full_name: str | None = None
    role: Role | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=72)


class PlotIn(BaseModel):
    code: str = Field(min_length=1, max_length=32)
    name: str = ""
    area_ha: float | None = None


class TreatmentIn(BaseModel):
    plot_id: int
    code: str = Field(min_length=1, max_length=64)
    name: str = ""
    factors: dict = {}


class PalmIn(BaseModel):
    code: str = Field(min_length=1, max_length=32)
    plot_id: int
    block_id: int | None = None
    treatment_id: int | None = None


class VariableIn(BaseModel):
    code: str = Field(min_length=1, max_length=32)
    name: str
    unit: str = ""
    min_value: float | None = None
    max_value: float | None = None


class MeasurementIn(BaseModel):
    palm_code: str
    variable_code: str
    measured_at: datetime
    depth_cm: float = -1
    moment: str = ""
    value: float
    quality: Quality = "valid"


class QualityUpdate(BaseModel):
    quality: Quality
