import pytest
from types import SimpleNamespace
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.models.models import Machine, SparePart, User
from app.routers import documents

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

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
    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

def test_stock_exit_never_goes_negative(client, db):
    part = SparePart(reference="TEST-1", name="Pièce test", quantity=5, minimum_stock=1)
    db.add(part)
    db.commit()
    response = client.post("/api/warehouse/movements", json={
        "spare_part_id": part.id, "movement_type": "EXIT", "quantity": 6
    })
    assert response.status_code == 409
    db.refresh(part)
    assert part.quantity == 5

def test_stock_entry_increases_quantity(client, db):
    part = SparePart(reference="TEST-2", name="Pièce entrée", quantity=3)
    db.add(part)
    db.commit()
    response = client.post("/api/warehouse/movements", json={
        "spare_part_id": part.id, "movement_type": "ENTRY", "quantity": 7
    })
    assert response.status_code == 200
    db.refresh(part)
    assert part.quantity == 10

def test_daily_report_persists_operational_details_and_computes_kpis(client, db):
    technician = User(
        full_name="Technicien test",
        email="technicien.test@ocp.demo",
        password_hash="unused",
        role="TECHNICIAN",
    )
    machine = Machine(code="REPORT-TEST", name="Machine test", machine_type="Convoyeur")
    db.add_all([technician, machine])
    db.commit()
    db.refresh(technician)
    db.refresh(machine)

    response = client.post("/api/reports", json={
        "report_number": "RPT-TEST-DETAILS",
        "report_date": "2026-12-17",
        "shift": "DAY",
        "machine_id": machine.id,
        "technician_id": technician.id,
        "hours_start": 100,
        "hours_end": 118,
        "machine_status": "Operational",
        "downtime_minutes": 360,
        "details": {
            "site_zone": "Mine",
            "operator_name": "Technicien test",
            "scheduled_hours": 24,
            "operating_hours": 18,
            "production_actual": 850,
            "production_target": 1000,
            "production_unit": "tonnes",
            "safety_incidents": 0,
            "downtime_entries": [{
                "time": "10:00",
                "duration_minutes": 360,
                "cause": "Panne mécanique",
                "action": "Remplacement d'une pièce",
            }],
            "technical_parameters": [{
                "name": "Température moteur",
                "value": "82",
                "unit": "°C",
            }],
        },
    })

    assert response.status_code == 200
    details = response.json()["details"]
    assert details["site_zone"] == "Mine"
    assert details["availability_percent"] == 75
    assert details["production_variance"] == -150
    assert details["production_achievement_percent"] == 85

    listed = client.get("/api/reports").json()
    assert listed[0]["details"]["downtime_entries"][0]["cause"] == "Panne mécanique"
    assert listed[0]["details"]["technical_parameters"][0]["value"] == "82"

def test_documents_use_private_blob_storage_when_configured(client, db, monkeypatch):
    monkeypatch.setattr(documents.settings, "blob_read_write_token", "test-token")

    async def put_blob(pathname, body, *, access, content_type):
        assert pathname.startswith("documents/")
        assert body == b"test document"
        assert access == "private"
        assert content_type == "application/pdf"
        return SimpleNamespace(pathname=pathname)

    async def get_blob(pathname, *, access):
        assert pathname.startswith("documents/")
        assert access == "private"
        return SimpleNamespace(body=b"test document")

    monkeypatch.setattr(documents.blob, "put_blob", put_blob)
    monkeypatch.setattr(documents.blob, "get_blob", get_blob)

    uploaded = client.post(
        "/api/documents",
        params={"title": "Test document"},
        files={"file": ("test.pdf", b"test document", "application/pdf")},
    )
    assert uploaded.status_code == 200
    document_id = uploaded.json()["id"]
    saved = db.get(documents.Document, document_id)
    assert saved.stored_path.startswith(documents.BLOB_PATH_PREFIX)

    downloaded = client.get(f"/api/documents/{document_id}/download")
    assert downloaded.status_code == 200
    assert downloaded.content == b"test document"
    assert downloaded.headers["content-disposition"].endswith("filename*=UTF-8''test.pdf")

def test_documents_use_local_storage_without_blob_configuration(client, db, monkeypatch, tmp_path):
    monkeypatch.setattr(documents.settings, "blob_read_write_token", None)
    monkeypatch.setattr(documents.settings, "upload_dir", str(tmp_path))

    uploaded = client.post(
        "/api/documents",
        params={"title": "Local document"},
        files={"file": ("local.txt", b"local document", "text/plain")},
    )
    assert uploaded.status_code == 200
    document_id = uploaded.json()["id"]
    saved = db.get(documents.Document, document_id)
    assert not saved.stored_path.startswith(documents.BLOB_PATH_PREFIX)

    downloaded = client.get(f"/api/documents/{document_id}/download")
    assert downloaded.status_code == 200
    assert downloaded.content == b"local document"
