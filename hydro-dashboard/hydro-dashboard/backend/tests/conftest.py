import os

# A dedicated database is required: the tests drop and recreate every table.
TEST_URL = os.environ.get("TEST_DATABASE_URL")
if not TEST_URL:
    raise RuntimeError("Set TEST_DATABASE_URL to an empty test database (tables are dropped!).")
os.environ["DATABASE_URL"] = TEST_URL

import pytest
from fastapi.testclient import TestClient

import seed
from app.db import Base, SessionLocal, engine
from app.main import app


@pytest.fixture(scope="session")
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    os.environ["DEMO_PASSWORD"] = "DemoPass2026"
    os.environ["ADMIN_PASSWORD"] = "TestAdmin2026"
    with SessionLocal() as db:
        seed.default_variables(db)
        seed.create_admin(db)
        seed.load_demo(db)
    with TestClient(app) as c:
        yield c


def login(client, username, password="DemoPass2026"):
    r = client.post("/api/auth/login", data={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["access_token"]}


@pytest.fixture(scope="session")
def admin(client):
    return login(client, "demo_admin")


@pytest.fixture(scope="session")
def saisie(client):
    return login(client, "demo_saisie")


@pytest.fixture(scope="session")
def lecture(client):
    return login(client, "demo_lecture")
