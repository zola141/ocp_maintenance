from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.models import SparePart, StockMovement, Supplier, WarehouseLocation
from app.schemas.schemas import SparePartCreate, StockMovementCreate

router = APIRouter(prefix="/warehouse", tags=["Magasin"])

@router.get("/parts")
def parts(db: Session = Depends(get_db)):
    return [{"id": p.id, "reference": p.reference, "name": p.name, "category": p.category,
             "quantity": p.quantity, "minimum_stock": p.minimum_stock, "unit": p.unit,
             "purchase_price": float(p.purchase_price), "status": "ZERO" if p.quantity == 0 else
             ("LOW" if p.quantity < p.minimum_stock else "OK")}
            for p in db.query(SparePart).order_by(SparePart.name).all()]

@router.post("/parts")
def create_part(data: SparePartCreate, db: Session = Depends(get_db)):
    if db.query(SparePart).filter(SparePart.reference == data.reference).first():
        raise HTTPException(status_code=409, detail="Référence déjà utilisée")
    part = SparePart(**data.model_dump())
    db.add(part)
    db.commit()
    db.refresh(part)
    return {"id": part.id, "reference": part.reference}

@router.post("/movements")
def stock_movement(data: StockMovementCreate, db: Session = Depends(get_db)):
    part = db.get(SparePart, data.spare_part_id)
    if not part:
        raise HTTPException(status_code=404, detail="Pièce introuvable")
    kind = data.movement_type.upper()
    if kind not in {"ENTRY", "EXIT", "TRANSFER"}:
        raise HTTPException(status_code=422, detail="Type de mouvement invalide")
    if kind == "EXIT":
        if part.quantity - data.quantity < 0:
            raise HTTPException(status_code=409, detail="Stock insuffisant: sortie refusée")
        part.quantity -= data.quantity
    elif kind == "ENTRY":
        part.quantity += data.quantity
    if kind == "TRANSFER" and data.from_location_id:
        part.location_id = data.to_location_id or part.location_id
    movement = StockMovement(**data.model_dump())
    db.add(movement)
    db.commit()
    db.refresh(movement)
    return {"id": movement.id, "quantity_available": part.quantity}

@router.get("/movements")
def movements(db: Session = Depends(get_db)):
    return [{"id": m.id, "spare_part_id": m.spare_part_id, "movement_type": m.movement_type,
             "quantity": m.quantity, "reference": m.reference, "movement_date": m.movement_date}
            for m in db.query(StockMovement).order_by(StockMovement.movement_date.desc()).all()]

@router.get("/suppliers")
def suppliers(db: Session = Depends(get_db)):
    return [{"id": s.id, "name": s.name, "contact": s.contact, "email": s.email, "phone": s.phone}
            for s in db.query(Supplier).all()]

