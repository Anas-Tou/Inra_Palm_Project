from .conftest import login

CSV_OK = "palmier;date;variable;valeur;profondeur;moment\n" \
         "DEMO-100-temoin-B1;2026-07-01 08:00;vwc;0,21;30;before\n" \
         "DEMO-100-temoin-B1;01/07/2026 14:00;vwc;0.27;30;2h\n"


def test_auth_required(client):
    assert client.get("/api/plots").status_code == 401
    assert client.get("/api/stats/summary", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_wrong_password(client):
    r = client.post("/api/auth/login", data={"username": "demo_admin", "password": "nope"})
    assert r.status_code == 401


def test_roles(client, admin, saisie, lecture):
    new = {"username": "alice", "password": "Longpass123", "role": "lecture"}
    assert client.post("/api/users", json=new, headers=lecture).status_code == 403
    assert client.post("/api/users", json=new, headers=saisie).status_code == 403
    assert client.post("/api/users", json=new, headers=admin).status_code == 201
    assert client.post("/api/users", json=new, headers=admin).status_code == 409
    assert login(client, "alice", "Longpass123")
    assert client.post("/api/users", json={**new, "username": "bob", "password": "short"},
                       headers=admin).status_code == 422
    m = {"palm_code": "DEMO-50-filet-B2", "variable_code": "vwc",
         "measured_at": "2026-08-01T08:00:00", "depth_cm": 10, "value": 0.2}
    assert client.post("/api/measurements", json=m, headers=lecture).status_code == 403


def test_admin_cannot_lock_self_out(client, admin):
    me = client.get("/api/auth/me", headers=admin).json()
    r = client.patch(f"/api/users/{me['id']}", json={"role": "lecture"}, headers=admin)
    assert r.status_code == 400


def test_add_measurement_duplicate_and_range(client, saisie):
    m = {"palm_code": "DEMO-50-filet-B2", "variable_code": "vwc",
         "measured_at": "2026-08-01T08:00:00", "depth_cm": 10, "value": 0.2}
    assert client.post("/api/measurements", json=m, headers=saisie).status_code == 201
    assert client.post("/api/measurements", json=m, headers=saisie).status_code == 409
    bad = {**m, "depth_cm": 20, "value": 0.95}          # outside 0 .. 0.6
    r = client.post("/api/measurements", json=bad, headers=saisie)
    assert r.status_code == 201 and r.json()["quality"] == "doubtful"
    assert client.post("/api/measurements", json={**m, "palm_code": "XX"}, headers=saisie).status_code == 422


def test_only_admin_changes_quality(client, admin, saisie):
    rows = client.get("/api/measurements?limit=1", headers=admin).json()
    mid = rows[0]["id"]
    assert client.patch(f"/api/measurements/{mid}", json={"quality": "removed"}, headers=saisie).status_code == 403
    assert client.patch(f"/api/measurements/{mid}", json={"quality": "doubtful"}, headers=admin).status_code == 200


def test_import_dry_run_then_commit(client, saisie, admin):
    files = {"file": ("test.csv", CSV_OK.encode(), "text/csv")}
    r = client.post("/api/measurements/import", files=files, headers=saisie)
    assert r.status_code == 200
    j = r.json()
    assert j["dry_run"] and j["accepted"] == 2 and j["inserted"] == 0
    r = client.post("/api/measurements/import?dry_run=false", files=files, headers=saisie).json()
    assert r["inserted"] == 2
    # second time: both rows already in the database
    r = client.post("/api/measurements/import?dry_run=false", files=files, headers=saisie).json()
    assert r["inserted"] == 0 and r["rejected"] == 2


def test_import_reports_errors(client, saisie):
    bad = ("palm,date,variable,value\n"
           "NOPE,2026-07-02,vwc,0.2\n"
           "DEMO-100-temoin-B1,not a date,vwc,0.2\n"
           "DEMO-100-temoin-B1,2026-07-02,xyz,0.2\n"
           "DEMO-100-temoin-B1,2026-07-02,vwc,abc\n"
           "DEMO-100-temoin-B1,2026-07-02,vwc,9.9\n")
    r = client.post("/api/measurements/import?dry_run=false",
                    files={"file": ("bad.csv", bad.encode(), "text/csv")}, headers=saisie).json()
    assert r["rejected"] == 4 and r["inserted"] == 1 and len(r["warnings"]) == 1
    msgs = " | ".join(e["message"] for e in r["errors"])
    assert "palmier inconnu" in msgs and "date illisible" in msgs and "variable inconnue" in msgs


def test_import_bad_files(client, saisie, lecture):
    f = {"file": ("x.csv", b"a,b\n1,2\n", "text/csv")}
    assert client.post("/api/measurements/import", files=f, headers=saisie).status_code == 422
    f = {"file": ("x.exe", b"MZ", "application/octet-stream")}
    assert client.post("/api/measurements/import", files=f, headers=saisie).status_code == 422
    f = {"file": ("x.csv", CSV_OK.encode(), "text/csv")}
    assert client.post("/api/measurements/import", files=f, headers=lecture).status_code == 403


def test_stats(client, lecture):
    s = client.get("/api/stats/summary", headers=lecture).json()
    assert s["has_demo_data"] and s["palms"] == 12
    prof = client.get("/api/stats/depth-profile?variable=vwc&moment=2h", headers=lecture).json()
    assert {p["depth_cm"] for p in prof} == {10, 20, 30, 40, 60, 100}
    assert len({p["treatment"] for p in prof}) == 6
    ts = client.get("/api/stats/timeseries?variable=vwc&depth_cm=30", headers=lecture).json()
    assert len(ts) >= 6 * 10


def test_stats_ignore_doubtful(client, admin, lecture):
    # the two deliberate 0.9 values must not pull the average up
    prof = client.get("/api/stats/depth-profile?variable=vwc", headers=lecture).json()
    assert max(p["mean"] for p in prof) < 0.4


def test_export_csv(client, lecture):
    r = client.get("/api/measurements/export.csv?variable=ec", headers=lecture)
    assert r.status_code == 200 and r.text.splitlines()[0].startswith("id,palm,treatment")
    assert len(r.text.splitlines()) > 100


def test_purge_demo(client):
    import seed
    from app.db import SessionLocal
    from app.models import Measurement, Palm
    from sqlalchemy import func, select
    with SessionLocal() as db:
        seed.purge_demo(db)
        assert db.scalar(select(func.count()).select_from(Palm)) == 0
        assert db.scalar(select(func.count()).select_from(Measurement).where(Measurement.source == "DEMO")) == 0
