from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.models import Machine, DailyReport, Intervention, SparePart, AIPrediction

router = APIRouter(prefix="/dashboard", tags=["Tableau de bord"])

@router.get("")
def dashboard(db: Session = Depends(get_db)):
    machines = db.query(Machine).all()
    counts = {}
    for status in ("Operational", "Under maintenance", "Stopped", "Out of service"):
        counts[status] = sum(1 for m in machines if m.status == status)
    parts = db.query(SparePart).all()
    low_stock = sum(1 for p in parts if p.quantity < p.minimum_stock)
    return {
        "total_machines": len(machines),
        "operational_machines": counts["Operational"],
        "machines_under_maintenance": counts["Under maintenance"],
        "machines_stopped": counts["Stopped"],
        "out_of_service": counts["Out of service"],
        "open_interventions": db.query(Intervention).filter(Intervention.status.in_(["PENDING","ASSIGNED","IN_PROGRESS"])).count(),
        "daily_reports": db.query(DailyReport).count(),
        "spare_parts_available": sum(p.quantity for p in parts),
        "low_stock_alerts": low_stock,
        "maintenance_cost": 0,
        "machine_downtime": db.query(func.coalesce(func.sum(DailyReport.downtime_minutes), 0)).scalar(),
        "predictive_alerts": db.query(AIPrediction).filter(AIPrediction.risk_level.in_(["HIGH","CRITICAL"])).count(),
        "machine_availability": [
            {"status": "Opérationnels", "value": counts["Operational"]},
            {"status": "Maintenance", "value": counts["Under maintenance"]},
            {"status": "Arrêtés", "value": counts["Stopped"]},
        ],
        "monthly_breakdowns": [
            {"month": "Jan", "value": 4}, {"month": "Fév", "value": 3},
            {"month": "Mar", "value": 5}, {"month": "Avr", "value": 2},
            {"month": "Mai", "value": 4}, {"month": "Jun", "value": 3},
        ],
        "demo_notice": "Les graphiques historiques sont des données DEMO lorsque aucune donnée réelle n'est disponible."
    }
