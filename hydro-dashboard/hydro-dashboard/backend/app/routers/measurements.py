import csv
import io
from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import importer
from ..config import MAX_UPLOAD_BYTES
from ..db import get_db
from ..deps import admin_only, any_user, can_write
from ..models import Measurement, Palm, Treatment, User, Variable
from ..schemas import MeasurementIn, QualityUpdate

router = APIRouter(prefix="/api/measurements", tags=["measurements"])


def _filtered(q, variable, plot_id, treatment_id, palm, date_from, date_to, depth_cm, quality):
    if variable:
        q = q.where(Variable.code == variable)
    if plot_id:
        q = q.where(Palm.plot_id == plot_id)
    if treatment_id:
        q = q.where(Palm.treatment_id == treatment_id)
    if palm:
        q = q.where(Palm.code == palm)
    if date_from:
        q = q.where(Measurement.measured_at >= date_from)
    if date_to:
        q = q.where(Measurement.measured_at < datetime.combine(date_to, datetime.max.time()))
    if depth_cm is not None:
        q = q.where(Measurement.depth_cm == depth_cm)
    if quality:
        q = q.where(Measurement.quality == quality)
    return q


def _base():
    return (select(Measurement, Palm.code, Variable.code, Variable.unit, Treatment.code)
            .join(Palm, Palm.id == Measurement.palm_id)
            .join(Variable, Variable.id == Measurement.variable_id)
            .outerjoin(Treatment, Treatment.id == Palm.treatment_id))


def _row(m, palm, var, unit, treat):
    return dict(id=m.id, palm=palm, treatment=treat, variable=var, unit=unit,
                measured_at=m.measured_at.isoformat(timespec="minutes"),
                depth_cm=m.depth_cm, moment=m.moment, value=m.value,
                quality=m.quality, source=m.source)




@router.get("")
def list_measurements(variable: str | None = None, plot_id: int | None = None,
                      treatment_id: int | None = None, palm: str | None = None,
                      date_from: datetime | None = None, date_to: datetime | None = None,
                      depth_cm: float | None = None, quality: str | None = None,
                      limit: int = Query(100, le=1000), offset: int = 0,
                      db: Session = Depends(get_db), _: User = Depends(any_user)):
    q = _filtered(_base(), variable, plot_id, treatment_id, palm,
                  date_from.date() if date_from else None, date_to.date() if date_to else None,
                  depth_cm, quality)
    q = q.order_by(Measurement.measured_at.desc(), Measurement.id.desc()).limit(limit).offset(offset)
    return [_row(*r) for r in db.execute(q)]


@router.get("/export.csv")
def export_csv(variable: str | None = None, plot_id: int | None = None,
               treatment_id: int | None = None, palm: str | None = None,
               date_from: datetime | None = None, date_to: datetime | None = None,
               depth_cm: float | None = None, quality: str | None = None,
               db: Session = Depends(get_db), _: User = Depends(any_user)):
    q = _filtered(_base(), variable, plot_id, treatment_id, palm,
                  date_from.date() if date_from else None, date_to.date() if date_to else None,
                  depth_cm, quality).order_by(Measurement.measured_at, Measurement.id)
    cols = ["id", "palm", "treatment", "variable", "unit", "measured_at", "depth_cm",
            "moment", "value", "quality", "source"]

    def gen():
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(cols)
        yield buf.getvalue()
        for r in db.execute(q):
            buf.seek(0); buf.truncate()
            row = _row(*r)
            # neutralise spreadsheet formulas in text cells
            w.writerow([("'" + str(row[c])) if isinstance(row[c], str) and row[c][:1] in "=+-@" else row[c]
                        for c in cols])
            yield buf.getvalue()

    return StreamingResponse(gen(), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": "attachment; filename=mesures.csv"})


def _check_range(var: Variable, value: float) -> str:
    if (var.min_value is not None and value < var.min_value) or \
       (var.max_value is not None and value > var.max_value):
        return "doubtful"
    return "valid"


@router.post("", status_code=201)
def add_measurement(body: MeasurementIn, db: Session = Depends(get_db),
                    user: User = Depends(can_write)):
    palm = db.scalar(select(Palm).where(Palm.code == body.palm_code))
    var = db.scalar(select(Variable).where(Variable.code == body.variable_code))
    if not palm:
        raise HTTPException(422, f"Palmier inconnu : {body.palm_code}")
    if not var:
        raise HTTPException(422, f"Variable inconnue : {body.variable_code}")
    quality = body.quality
    if quality == "valid":
        quality = _check_range(var, body.value)   # out of range -> doubtful
    m = Measurement(palm_id=palm.id, variable_id=var.id, measured_at=body.measured_at,
                    depth_cm=body.depth_cm, moment=body.moment, value=body.value,
                    quality=quality, source="saisie manuelle", created_by=user.id)
    db.add(m)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Une mesure existe déjà pour ce palmier, cette variable, cette date et cette profondeur")
    return {"id": m.id, "quality": m.quality}


@router.patch("/{measurement_id}")
def set_quality(measurement_id: int, body: QualityUpdate, db: Session = Depends(get_db),
                _: User = Depends(admin_only)):
    m = db.get(Measurement, measurement_id)
    if not m:
        raise HTTPException(404, "Mesure introuvable")
    m.quality = body.quality       # never delete: flag instead
    db.commit()
    return {"id": m.id, "quality": m.quality}


@router.post("/import")
async def import_file(file: UploadFile = File(...), dry_run: bool = True,
                      db: Session = Depends(get_db), user: User = Depends(can_write)):
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Fichier trop volumineux")
    try:
        df = importer.read_table(file.filename or "", content)
    except ValueError as e:
        raise HTTPException(422, str(e))
    except Exception:
        raise HTTPException(422, "Fichier illisible")

    palms = {p.code: p.id for p in db.scalars(select(Palm))}
    variables = {v.code: v for v in db.scalars(select(Variable))}
    existing = set(db.execute(select(Measurement.palm_id, Measurement.variable_id,
                                     Measurement.measured_at, Measurement.depth_cm)).all())
    errors, warnings, rows, seen = [], [], [], set()
    for i, r in df.iterrows():
        line = int(i) + 2                    # header = line 1
        palm_code = str(r["palm"]).strip()
        var_code = str(r["variable"]).strip()
        when = importer.parse_date(r["date"])
        value = importer.parse_number(r["value"])
        depth = importer.parse_number(r["depth_cm"]) if "depth_cm" in df.columns else None
        depth = -1.0 if depth is None else depth
        moment = str(r["moment"]).strip() if "moment" in df.columns and str(r["moment"]) != "nan" else ""
        problem = None
        if palm_code not in palms:
            problem = f"palmier inconnu « {palm_code} »"
        elif var_code not in variables:
            problem = f"variable inconnue « {var_code} »"
        elif when is None:
            problem = f"date illisible « {r['date']} »"
        elif value is None:
            problem = f"valeur manquante ou illisible « {r['value']} »"
        else:
            key = (palms[palm_code], variables[var_code].id, when, depth)
            if key in seen:
                problem = "doublon dans le fichier"
            elif key in existing:
                problem = "mesure déjà présente dans la base"
            else:
                seen.add(key)
        if problem:
            errors.append({"line": line, "message": problem})
            continue
        quality = _check_range(variables[var_code], value)
        if quality == "doubtful":
            warnings.append({"line": line, "message": f"valeur hors plage plausible ({value}), marquée « douteuse »"})
        rows.append(Measurement(palm_id=palms[palm_code], variable_id=variables[var_code].id,
                                measured_at=when, depth_cm=depth, moment=moment, value=value,
                                quality=quality, source=f"{file.filename}:{line}",
                                created_by=user.id))
    inserted = 0
    if not dry_run and rows:
        db.add_all(rows)
        db.commit()
        inserted = len(rows)
    return {"dry_run": dry_run, "total_rows": len(df), "accepted": len(rows),
            "rejected": len(errors), "inserted": inserted,
            "errors": errors[:200], "warnings": warnings[:200]}
