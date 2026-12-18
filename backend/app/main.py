from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import Base, engine, SessionLocal
from app.core.security import hash_password
from app.models import models
from app.routers import auth, machines, reports, warehouse, interventions, dashboard, ai, documents

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if not db.query(models.User).first():
            db.add(models.User(full_name="Administrateur DEMO", email="admin@ocp.demo",
                               password_hash=hash_password("Admin123!"), role="ADMIN", department="Maintenance"))
            db.add(models.User(full_name="Technicien DEMO", email="tech@ocp.demo",
                               password_hash=hash_password("Tech1234!"), role="TECHNICIAN", department="Maintenance"))
            db.add(models.Machine(code="DEMO-D11T", name="Caterpillar D11T", machine_type="Bulldozer",
                                  manufacturer="Caterpillar", model="D11T", status="Operational", department="Mine"))
            db.add(models.Machine(code="DEMO-994F", name="Caterpillar 994F", machine_type="Chargeuse",
                                  manufacturer="Caterpillar", model="994F", status="Under maintenance", department="Mine"))
            db.commit()
    finally:
        db.close()
    yield

app = FastAPI(
    title="OCP Smart Maintenance API",
    description="API complète pour la gestion industrielle de maintenance. Les données exemple sont explicitement identifiées DEMO.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

app.include_router(auth.router, prefix="/api")
app.include_router(machines.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(warehouse.router, prefix="/api")
app.include_router(interventions.router, prefix="/api")
app.include_router(interventions.plans_router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(ai.router, prefix="/api")
app.include_router(documents.router, prefix="/api")

@app.get("/api/health")
def health():
    return {"status": "ok", "application": "OCP Smart Maintenance"}
