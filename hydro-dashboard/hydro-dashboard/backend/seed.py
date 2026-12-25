"""Initial data.

  python seed.py admin                 create the first administrator
                                       (ADMIN_USERNAME / ADMIN_PASSWORD env vars)
  python seed.py demo                  load SYNTHETIC demonstration data
  python seed.py purge-demo            remove every demonstration row again

Demonstration data is made up (random numbers following a plausible soil-moisture
pattern).  Everything it creates is prefixed "DEMO-" and its measurements have
source = "DEMO", so `purge-demo` removes all of it and nothing else.
"""
import os
import random
import secrets
import sys
from datetime import datetime, timedelta

from sqlalchemy import delete, select

from app.db import SessionLocal
from app.models import Block, Measurement, Palm, Plot, Treatment, User, Variable
from app.security import hash_password

DEPTHS = [10, 20, 30, 40, 60, 100]


def create_admin(db):
    username = os.environ.get("ADMIN_USERNAME", "admin")
    password = os.environ.get("ADMIN_PASSWORD")
    if db.scalar(select(User).where(User.username == username)):
        print(f"User '{username}' already exists - nothing done.")
        return
    generated = password is None
    password = password or secrets.token_urlsafe(12)
    db.add(User(username=username, full_name="Administrateur", role="admin",
                password_hash=hash_password(password)))
    db.commit()
    print(f"Administrator created: {username}" + (f" / {password}  (generated - change it)" if generated else ""))


def default_variables(db):
    for code, name, unit, lo, hi in [
        ("vwc", "Teneur en eau volumique", "m3/m3", 0.0, 0.6),
        ("ec", "Conductivité électrique du sol", "mS/cm", 0.0, 30.0),
    ]:
        if not db.scalar(select(Variable).where(Variable.code == code)):
            db.add(Variable(code=code, name=name, unit=unit, min_value=lo, max_value=hi))
    db.commit()


def purge_demo(db):
    demo_palms = select(Palm.id).where(Palm.code.like("DEMO-%"))
    # every measurement on a demo palm goes too (including ones typed in while testing)
    db.execute(delete(Measurement).where(Measurement.palm_id.in_(demo_palms)))
    db.execute(delete(Measurement).where(Measurement.source == "DEMO"))
    db.execute(delete(Palm).where(Palm.code.like("DEMO-%")))
    db.execute(delete(Treatment).where(Treatment.code.like("DEMO-%")))
    db.execute(delete(Block).where(Block.code.like("DEMO-%")))
    db.execute(delete(Plot).where(Plot.code.like("DEMO-%")))
    db.execute(delete(User).where(User.username.like("demo_%")))
    db.commit()
    print("Demonstration data removed.")


def load_demo(db):
    if db.scalar(select(Plot).where(Plot.code == "DEMO-P1")):
        print("Demo data already loaded.")
        return
    default_variables(db)
    rnd = random.Random(42)
    plot = Plot(code="DEMO-P1", name="Parcelle de démonstration (données fictives)", area_ha=0.5)
    db.add(plot)
    db.flush()
    blocks = [Block(plot_id=plot.id, code=f"DEMO-B{i}") for i in (1, 2)]
    db.add_all(blocks)
    treatments = []
    for irr in (100, 75, 50):
        for cover in ("temoin", "filet"):
            treatments.append(Treatment(
                plot_id=plot.id, code=f"DEMO-{irr}-{cover}",
                name=f"{irr} % - {cover}", factors={"irrigation": f"{irr} %", "couverture": cover}))
    db.add_all(treatments)
    db.flush()
    palms = []
    for t in treatments:
        for b in blocks:
            palms.append(Palm(code=f"DEMO-{t.code[5:]}-{b.code[-2:]}", plot_id=plot.id,
                              block_id=b.id, treatment_id=t.id))
    db.add_all(palms)
    db.flush()
    vwc = db.scalar(select(Variable).where(Variable.code == "vwc"))
    ec = db.scalar(select(Variable).where(Variable.code == "ec"))
    start = datetime(2026, 4, 6, 8, 0)
    irr_of = {t.id: int(t.factors["irrigation"].split()[0]) for t in treatments}
    cover_of = {t.id: t.factors["couverture"] for t in treatments}
    rows = []
    for p in palms:
        irr, cover = irr_of[p.treatment_id], cover_of[p.treatment_id]
        for week in range(10):
            day = start + timedelta(days=7 * week)
            for moment, hour in (("before", 8), ("2h", 14)):
                when = day.replace(hour=hour)
                for d in DEPTHS:
                    base = 0.14 + 0.0015 * d + (irr - 50) * 0.0004
                    if cover == "filet" and d <= 20:
                        base += 0.02
                    gain = 0.0
                    if moment == "2h":
                        gain = max(0.0, 0.045 * (irr / 100) * (1 - d / 120))
                    v = base + gain + rnd.gauss(0, 0.006)
                    rows.append(Measurement(palm_id=p.id, variable_id=vwc.id, measured_at=when,
                                            depth_cm=d, moment=moment, value=round(v, 4),
                                            quality="valid", source="DEMO"))
            for d in (30, 60, 100):
                v = 0.5 + 0.012 * d + rnd.gauss(0, 0.08)
                rows.append(Measurement(palm_id=p.id, variable_id=ec.id, measured_at=day,
                                        depth_cm=d, moment="", value=round(v, 3),
                                        quality="valid", source="DEMO"))
    # two deliberate bad values so the quality filter has something to show
    rows[7].value, rows[7].quality = 0.93, "doubtful"
    rows[250].value, rows[250].quality = 0.88, "doubtful"
    db.add_all(rows)
    for username, role in (("demo_admin", "admin"), ("demo_saisie", "saisie"), ("demo_lecture", "lecture")):
        pw = os.environ.get("DEMO_PASSWORD") or secrets.token_urlsafe(10)
        db.add(User(username=username, full_name=f"Compte démo ({role})", role=role,
                    password_hash=hash_password(pw)))
        print(f"  {username} / {pw}")
    db.commit()
    print(f"Demo data loaded: {len(palms)} palms, {len(rows)} measurements.")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    with SessionLocal() as db:
        if cmd == "admin":
            default_variables(db)
            create_admin(db)
        elif cmd == "demo":
            load_demo(db)
        elif cmd == "purge-demo":
            purge_demo(db)
        else:
            print(__doc__)
