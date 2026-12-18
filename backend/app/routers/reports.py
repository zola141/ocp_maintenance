from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.models.models import DailyReport, DailyReportOperationalDetails, Machine, ReportActivity
from app.schemas.schemas import ReportCreate

router = APIRouter(prefix="/reports", tags=["Rapports journaliers"])

def report_details_payload(report: DailyReport):
    if not report.operational_details:
        return None
    details = report.operational_details.details
    scheduled_hours = details.get("scheduled_hours", 0)
    operating_hours = details.get("operating_hours", 0)
    production_actual = details.get("production_actual", 0)
    production_target = details.get("production_target", 0)
    return {
        **details,
        "availability_percent": round(operating_hours / scheduled_hours * 100, 2) if scheduled_hours else None,
        "production_variance": round(production_actual - production_target, 2),
        "production_achievement_percent": round(production_actual / production_target * 100, 2) if production_target else None,
    }

@router.get("")
def list_reports(machine_id: int | None = None, status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(DailyReport).options(
        joinedload(DailyReport.machine),
        joinedload(DailyReport.operational_details),
    )
    if machine_id:
        q = q.filter(DailyReport.machine_id == machine_id)
    if status:
        q = q.filter(DailyReport.status == status)
    return [{"id": r.id, "report_number": r.report_number, "report_date": r.report_date,
             "shift": r.shift, "machine_id": r.machine_id, "machine_code": r.machine.code,
             "machine_name": r.machine.name, "machine_status": r.machine_status,
             "hours_start": r.hours_start, "hours_end": r.hours_end, "department": r.department,
             "downtime_minutes": r.downtime_minutes, "status": r.status,
             "technician_id": r.technician_id, "details": report_details_payload(r)}
            for r in q.order_by(DailyReport.report_date.desc()).all()]

@router.post("")
def create_report(data: ReportCreate, db: Session = Depends(get_db)):
    if db.query(DailyReport).filter(DailyReport.report_number == data.report_number).first():
        raise HTTPException(status_code=409, detail="Numéro de rapport déjà utilisé")
    payload = data.model_dump(exclude={"activities", "details"})
    report = DailyReport(**payload)
    if data.details:
        report.operational_details = DailyReportOperationalDetails(
            details=data.details.model_dump(mode="json")
        )
    db.add(report)
    db.flush()
    for activity in data.activities:
        db.add(ReportActivity(report_id=report.id, **activity.model_dump()))
    db.commit()
    db.refresh(report)
    return {
        "id": report.id,
        "report_number": report.report_number,
        "status": report.status,
        "details": report_details_payload(report),
    }

@router.post("/{report_id}/validate")
def validate_report(report_id: int, approved: bool = Query(True), comment: str | None = None, db: Session = Depends(get_db)):
    report = db.get(DailyReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Rapport introuvable")
    report.status = "VALIDATED" if approved else "REJECTED"
    report.validation_comment = comment
    db.commit()
    return {"id": report.id, "status": report.status}
