from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import any_user
from ..models import Measurement, Palm, Plot, Treatment, User, Variable

router = APIRouter(prefix="/api/stats", tags=["stats"])


def _scope(q, variable, plot_id, date_from, date_to, moment=None):
    q = q.where(Variable.code == variable, Measurement.quality == "valid")
    if plot_id:
        q = q.where(Palm.plot_id == plot_id)
    if date_from:
        q = q.where(func.date(Measurement.measured_at) >= date_from)
    if date_to:
        q = q.where(func.date(Measurement.measured_at) <= date_to)
    if moment:
        q = q.where(Measurement.moment == moment)
    return q


@router.get("/summary")
def summary(db: Session = Depends(get_db), _: User = Depends(any_user)):
    by_q = dict(db.execute(select(Measurement.quality, func.count()).group_by(Measurement.quality)).all())
    lo, hi = db.execute(select(func.min(Measurement.measured_at), func.max(Measurement.measured_at))).one()
    demo = db.scalar(select(func.count()).select_from(Measurement).where(Measurement.source == "DEMO"))
    return {"plots": db.scalar(select(func.count()).select_from(Plot)),
            "palms": db.scalar(select(func.count()).select_from(Palm)),
            "measurements": sum(by_q.values()), "by_quality": by_q,
            "first": lo.isoformat() if lo else None, "last": hi.isoformat() if hi else None,
            "has_demo_data": bool(demo)}


@router.get("/depth-profile")
def depth_profile(variable: str, plot_id: int | None = None, date_from: date | None = None,
                  date_to: date | None = None, moment: str | None = None,
                  db: Session = Depends(get_db), _: User = Depends(any_user)):
    """Mean value per treatment and depth (valid values only)."""
    q = (select(Treatment.code, Measurement.depth_cm, func.avg(Measurement.value), func.count())
         .select_from(Measurement)
         .join(Palm, Palm.id == Measurement.palm_id)
         .join(Variable, Variable.id == Measurement.variable_id)
         .join(Treatment, Treatment.id == Palm.treatment_id)
         .where(Measurement.depth_cm >= 0)
         .group_by(Treatment.code, Measurement.depth_cm)
         .order_by(Treatment.code, Measurement.depth_cm))
    q = _scope(q, variable, plot_id, date_from, date_to, moment)
    return [dict(treatment=t, depth_cm=d, mean=round(m, 5), n=n) for t, d, m, n in db.execute(q)]


@router.get("/timeseries")
def timeseries(variable: str, plot_id: int | None = None, depth_cm: float | None = None,
               date_from: date | None = None, date_to: date | None = None,
               moment: str | None = None,
               db: Session = Depends(get_db), _: User = Depends(any_user)):
    """Daily mean per treatment."""
    day = func.date(Measurement.measured_at)
    q = (select(day, Treatment.code, func.avg(Measurement.value), func.count())
         .select_from(Measurement)
         .join(Palm, Palm.id == Measurement.palm_id)
         .join(Variable, Variable.id == Measurement.variable_id)
         .join(Treatment, Treatment.id == Palm.treatment_id)
         .group_by(day, Treatment.code).order_by(day, Treatment.code))
    if depth_cm is not None:
        q = q.where(Measurement.depth_cm == depth_cm)
    q = _scope(q, variable, plot_id, date_from, date_to, moment)
    return [dict(date=d.isoformat(), treatment=t, mean=round(m, 5), n=n) for d, t, m, n in db.execute(q)]


@router.get("/moments")
def moments(db: Session = Depends(get_db), _: User = Depends(any_user)):
    rows = db.scalars(select(Measurement.moment).where(Measurement.moment != "").distinct().order_by(Measurement.moment))
    return list(rows)
