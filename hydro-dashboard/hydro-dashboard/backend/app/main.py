from fastapi import FastAPI

from .routers import auth, measurements, reference, stats, users

app = FastAPI(title="Plateforme de données du projet", docs_url="/api/docs",
              openapi_url="/api/openapi.json")
for r in (auth, users, reference, measurements, stats):
    app.include_router(r.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
