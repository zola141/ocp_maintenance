from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.models import Intervention, MaintenancePlan
from app.schemas.schemas import InterventionCreate, MaintenancePlanCreate

router = APIRouter(prefix="/interventions", tags=["Interventions"])

@router.get("")
def list_interventions(db: Session = Depends(get_db)):
    return [{"id": i.id, "intervention_number": i.intervention_number, "machine_id": i.machine_id,
             "problem_description": i.problem_description, "priority": i.priority,
             "technician_id": i.technician_id, "status": i.status, "start_date": i.start_date}
            for i in db.query(Intervention).order_by(Intervention.start_date.desc()).all()]

@router.post("")
def create_intervention(data: InterventionCreate, db: Session = Depends(get_db)):
    intervention = Intervention(**data.model_dump())
    db.add(intervention)
    db.commit()
    db.refresh(intervention)
    return {"id": intervention.id, "intervention_number": intervention.intervention_number, "status": intervention.status}

@router.patch("/{intervention_id}/status")
def update_status(intervention_id: int, status: str, db: Session = Depends(get_db)):
    intervention = db.get(Intervention, intervention_id)
    if not intervention:
        raise HTTPException(status_code=404, detail="Intervention introuvable")
    if status.upper() not in {"PENDING", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "VALIDATED"}:
        raise HTTPException(status_code=422, detail="Statut invalide")
    intervention.status = status.upper()
    db.commit()
    return {"id": intervention.id, "status": intervention.status}

plans_router = APIRouter(prefix="/plans", tags=["Maintenance préventive"])

@plans_router.get("")
def list_plans(db: Session = Depends(get_db)):
    return [{"id": p.id, "machine_id": p.machine_id, "title": p.title, "maintenance_type": p.maintenance_type,
             "interval_hours": p.interval_hours, "interval_days": p.interval_days,
             "next_due_date": p.next_due_date, "status": p.status}
            for p in db.query(MaintenancePlan).all()]

@plans_router.post("")
def create_plan(data: MaintenancePlanCreate, db: Session = Depends(get_db)):
    plan = MaintenancePlan(**data.model_dump())
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return {"id": plan.id, "title": plan.title}
