import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.security import hash_password, verify_password
from app.models.models import User
from app.routers.auth import router as auth_router

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
api_test_app = FastAPI()
api_test_app.include_router(auth_router, prefix="/api")


@pytest.fixture()
def db():
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db):
    def override_db():
        yield db

    api_test_app.dependency_overrides[get_db] = override_db
    with TestClient(api_test_app) as test_client:
        yield test_client
    api_test_app.dependency_overrides.clear()


def test_password_reset_updates_existing_user(client, db, monkeypatch):
    monkeypatch.setattr(settings, "password_reset_token", SecretStr("t" * 48))
    user = User(
        full_name="Administrateur test",
        email="admin@ocp.demo",
        password_hash=hash_password("OldPassword123!"),
        role="ADMIN",
    )
    db.add(user)
    db.commit()

    response = client.post(
        "/api/auth/reset-password",
        headers={"X-Password-Reset-Token": "t" * 48},
        json={"email": "admin@ocp.demo", "password": "NewPassword123!"},
    )

    assert response.status_code == 200
    db.refresh(user)
    assert verify_password("NewPassword123!", user.password_hash)
    login_response = client.post(
        "/api/auth/login",
        json={"email": "admin@ocp.demo", "password": "NewPassword123!"},
    )
    assert login_response.status_code == 200


def test_password_reset_rejects_invalid_token(client, db, monkeypatch):
    monkeypatch.setattr(settings, "password_reset_token", SecretStr("t" * 48))
    user = User(
        full_name="Administrateur test",
        email="admin@ocp.demo",
        password_hash=hash_password("OldPassword123!"),
        role="ADMIN",
    )
    db.add(user)
    db.commit()

    response = client.post(
        "/api/auth/reset-password",
        headers={"X-Password-Reset-Token": "wrong-token"},
        json={"email": "admin@ocp.demo", "password": "NewPassword123!"},
    )

    assert response.status_code == 403
    db.refresh(user)
    assert verify_password("OldPassword123!", user.password_hash)


def test_password_reset_is_disabled_without_configured_token(client, monkeypatch):
    monkeypatch.setattr(settings, "password_reset_token", None)

    response = client.post(
        "/api/auth/reset-password",
        json={"email": "admin@ocp.demo", "password": "NewPassword123!"},
    )

    assert response.status_code == 403
