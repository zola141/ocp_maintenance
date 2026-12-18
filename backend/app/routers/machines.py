from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.models import Machine, Component
from app.schemas.schemas import MachineCreate, MachineOut

router = APIRouter(prefix="/machines", tags=["Équipements"])

@router.get("", response_model=list[MachineOut])
def list_machines(db: Session = Depends(get_db)):
    return db.query(Machine).order_by(Machine.name).all()

@router.post("", response_model=MachineOut)
def create_machine(data: MachineCreate, db: Session = Depends(get_db)):
    if db.query(Machine).filter(Machine.code == data.code).first():
        raise HTTPException(status_code=409, detail="Code équipement déjà utilisé")
    machine = Machine(**data.model_dump())
    db.add(machine)
    db.commit()
    db.refresh(machine)
    return machine

@router.get("/{machine_id}", response_model=MachineOut)
def get_machine(machine_id: int, db: Session = Depends(get_db)):
    machine = db.get(Machine, machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Équipement introuvable")
    return machine

@router.get("/{machine_id}/components")
def components(machine_id: int, db: Session = Depends(get_db)):
    return [{"id": c.id, "name": c.name, "code": c.code, "description": c.description}
            for c in db.query(Component).filter(Component.machine_id == machine_id).all()]

