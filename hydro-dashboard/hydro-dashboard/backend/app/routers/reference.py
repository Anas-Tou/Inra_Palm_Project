from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import admin_only, any_user
from ..models import Block, Palm, Plot, Treatment, User, Variable
from ..schemas import PalmIn, PlotIn, TreatmentIn, VariableIn

router = APIRouter(prefix="/api", tags=["reference"])


def _save(db: Session, obj):
    db.add(obj)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Cet élément existe déjà ou référence un élément inconnu")
    return obj


@router.get("/plots")
def plots(db: Session = Depends(get_db), _: User = Depends(any_user)):
    return [dict(id=p.id, code=p.code, name=p.name, area_ha=p.area_ha)
            for p in db.scalars(select(Plot).order_by(Plot.code))]


@router.post("/plots", status_code=201)
def add_plot(body: PlotIn, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    p = _save(db, Plot(**body.model_dump()))
    return dict(id=p.id, code=p.code)


@router.get("/treatments")
def treatments(plot_id: int | None = None, db: Session = Depends(get_db),
               _: User = Depends(any_user)):
    q = select(Treatment).order_by(Treatment.code)
    if plot_id:
        q = q.where(Treatment.plot_id == plot_id)
    return [dict(id=t.id, plot_id=t.plot_id, code=t.code, name=t.name, factors=t.factors)
            for t in db.scalars(q)]


@router.post("/treatments", status_code=201)
def add_treatment(body: TreatmentIn, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    t = _save(db, Treatment(**body.model_dump()))
    return dict(id=t.id, code=t.code)


@router.get("/blocks")
def blocks(db: Session = Depends(get_db), _: User = Depends(any_user)):
    return [dict(id=b.id, plot_id=b.plot_id, code=b.code)
            for b in db.scalars(select(Block).order_by(Block.plot_id, Block.code))]


@router.get("/palms")
def palms(plot_id: int | None = None, db: Session = Depends(get_db), _: User = Depends(any_user)):
    q = select(Palm).order_by(Palm.code)
    if plot_id:
        q = q.where(Palm.plot_id == plot_id)
    return [dict(id=p.id, code=p.code, plot_id=p.plot_id, block_id=p.block_id,
                 treatment_id=p.treatment_id) for p in db.scalars(q)]


@router.post("/palms", status_code=201)
def add_palm(body: PalmIn, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    p = _save(db, Palm(**body.model_dump()))
    return dict(id=p.id, code=p.code)


@router.get("/variables")
def variables(db: Session = Depends(get_db), _: User = Depends(any_user)):
    return [dict(id=v.id, code=v.code, name=v.name, unit=v.unit,
                 min_value=v.min_value, max_value=v.max_value)
            for v in db.scalars(select(Variable).order_by(Variable.code))]


@router.post("/variables", status_code=201)
def add_variable(body: VariableIn, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    v = _save(db, Variable(**body.model_dump()))
    return dict(id=v.id, code=v.code)
