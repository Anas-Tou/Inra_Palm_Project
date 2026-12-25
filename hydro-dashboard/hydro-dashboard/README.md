# Project data platform (dashboard)

Web dashboard for field measurements (soil moisture, salinity, ...) organised by
plot, block, treatment and palm. French interface. First version: **dashboard, login with roles, manual entry, CSV/Excel import with checks, CSV export**.
The stock-management application is a separate module, not included here.

## Roles
| Role | Dashboard | Enter / import data | Users, reference data, data quality |
|---|---|---|---|
| `lecture` (read-only) | yes | no | no |
| `saisie` (data entry) | yes | yes | no |
| `admin` | yes | yes | yes |

Rights are enforced by the API, not only hidden in the interface.

## Run with Docker
```sh
cp .env.example .env          # then edit: DB_PASSWORD, SECRET_KEY (long random values)
docker compose up -d --build
docker compose logs backend   # shows the generated admin password if ADMIN_PASSWORD was empty
```
Open http://localhost:8080 . The database is not exposed outside Docker.
Change the administrator password after the first login (Administration page).

Optional demonstration data (SYNTHETIC, clearly labelled, for trying the interface):
```sh
docker compose exec backend python seed.py demo         # prints 3 demo accounts
docker compose exec backend python seed.py purge-demo   # removes ALL demo data and demo accounts
```
**Run `purge-demo` before real use.** The dashboard shows a banner while demo data exists.

## Backups
`./scripts/backup.sh` writes a compressed dump to `backups/` (keeps 30). Schedule it daily with cron
and **test a restore** (instructions at the end of the script). Copy backups to another machine.

## Importing files
Page "Saisie et import": a `.csv` or `.xlsx` file, one value per row:

| column | meaning |
|---|---|
| `palmier` | palm code (must exist in the reference data) |
| `date` | `2026-04-12 08:00` or `12/04/2026 08:00` |
| `variable` | variable code (must exist) |
| `valeur` | number, decimal point or comma |
| `profondeur` | optional, cm |
| `moment` | optional (before, 2h, 24h ...) |

"Vérifier sans importer" lists every rejected line (unknown palm, bad date, duplicate, ...) and every
value outside the plausible range of its variable (those are imported as *douteuse*, never silently kept as valid).
Values are never deleted: an admin flags them *valide / douteuse / supprimée*; charts use valid values only.
Real files will have other column names: add them to `ALIASES` in `backend/app/importer.py`.

## When the real data arrives
1. `seed.py purge-demo`.
2. Administration > Référentiel: create plots, treatments, palms and variables (with plausible min/max).
   A new variable (salinity, pH, ...) is a new row, **no code or schema change**.
3. Import the files; adapt `ALIASES` if their columns differ.

## Develop without Docker
```sh
# backend (needs PostgreSQL)
cd backend && pip install -r requirements.txt
export DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/hydro
alembic upgrade head && ADMIN_PASSWORD=... python seed.py admin
uvicorn app.main:app --reload            # API docs: http://localhost:8000/api/docs
# frontend
cd frontend && npm install && npm run dev   # http://localhost:5173 (proxies /api)
# tests (use an EMPTY test database: tables are dropped)
TEST_DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/hydro_test python -m pytest
```
Schema changes: edit `backend/app/models.py`, then `alembic revision --autogenerate -m "what changed"`.

## Notes
- Hosting: the contract restricts where project data may be stored (Art. 23). Install this on a server agreed with UM6P / INRA,
  not on a personal machine or personal cloud account.
- Put the site behind HTTPS (reverse proxy or the institution's server) before exposing it beyond the local network.
- Tested here: backend against PostgreSQL 16 (13 automated tests), frontend build and browser run (desktop and phone width).
  The Docker files were **not** run in the build environment (no Docker available): the first `docker compose up` may need small fixes.
- Not included yet: password-reset by e-mail, login attempt limiting, audit log of edits, stock module.
