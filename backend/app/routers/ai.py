from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
import pandas as pd
from datetime import datetime
import json
from pathlib import Path
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.models import SensorReading, AIPrediction
from app.services.ai_service import (
    DEFAULT_DEMO_HISTORY_PATH,
    PredictiveMaintenanceService,
    TARGET_COLUMNS,
)

router = APIRouter(prefix="/ai", tags=["Maintenance prédictive"])
service = PredictiveMaintenanceService()

class PredictionRequest(BaseModel):
    temperature: float
    pressure: float = Field(ge=0)
    vibration: float = Field(ge=0)
    oil_condition: float = Field(default=0, ge=0, le=100)
    operating_hours: float = Field(default=0, ge=0)
    engine_load: float = Field(default=0, ge=0, le=100)
    model: str = "random_forest"

@router.post("/import-sensors")
async def import_sensors(machine_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.lower().endswith((".csv", ".xlsx")):
        raise HTTPException(status_code=415, detail="Format attendu: CSV ou Excel")
    content = await file.read()
    try:
        df = service.read_dataset(content, file.filename)
    except ValueError as exc:
        raise HTTPException(status_code=415, detail=str(exc))
    required = {"temperature", "pressure", "vibration"}
    df.columns = df.columns.str.strip().str.lower()
    missing = required - set(df.columns)
    if missing:
        raise HTTPException(status_code=422, detail=f"Colonnes obligatoires manquantes: {', '.join(sorted(missing))}")
    for _, row in df.fillna(df.mean(numeric_only=True)).iterrows():
        db.add(SensorReading(machine_id=machine_id, reading_date=pd.Timestamp.now().to_pydatetime(),
            temperature=float(row.get("temperature", 0) or 0), pressure=float(row.get("pressure", 0) or 0),
            vibration=float(row.get("vibration", 0) or 0), oil_condition=float(row.get("oil_condition", 0) or 0),
            operating_hours=float(row.get("operating_hours", 0) or 0), engine_load=float(row.get("engine_load", 0) or 0),
            data_source="REAL"))
    db.commit()
    return {"imported_rows": len(df), "data_source": "REAL", "columns": list(df.columns)}

@router.post("/analyze")
async def analyze_dataset(file: UploadFile = File(...)):
    if not file.filename.lower().endswith((".csv", ".xlsx")):
        raise HTTPException(status_code=415, detail="Format attendu: CSV ou Excel")
    content = await file.read()
    try:
        df = service.read_dataset(content, file.filename)
    except ValueError as exc:
        raise HTTPException(status_code=415, detail=str(exc))
    analysis = service.analyze(df)
    analysis["available_targets"] = [column for column in TARGET_COLUMNS if column in df.columns.str.lower()]
    return analysis

@router.post("/train")
async def train_model(
    file: UploadFile = File(...),
    target: str = Query("historical_failures"),
    model: str = Query("random_forest"),
):
    if model not in {"random_forest", "decision_tree"}:
        raise HTTPException(status_code=422, detail="Modèle supporté: random_forest ou decision_tree")
    content = await file.read()
    try:
        df = service.read_dataset(content, file.filename)
        return service.train(df, target, model)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

@router.post("/train-demo")
def train_demo_model(model: str = Query("random_forest")):
    if model not in {"random_forest", "decision_tree"}:
        raise HTTPException(status_code=422, detail="Modèle supporté: random_forest ou decision_tree")
    try:
        history = service.load_default_demo_history()
        result = service.train(history, "historical_failures", model, data_source="DEMO")
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {
        **result,
        "demo_notice": "Entraînement sur le fichier historique synthétique par défaut; résultats non adaptés à une décision opérationnelle.",
    }

@router.get("/demo-history")
def download_demo_history():
    if not DEFAULT_DEMO_HISTORY_PATH.is_file():
        raise HTTPException(status_code=500, detail="Historique DEMO par défaut introuvable.")
    return FileResponse(
        DEFAULT_DEMO_HISTORY_PATH,
        media_type="text/csv",
        filename=DEFAULT_DEMO_HISTORY_PATH.name,
    )

@router.post("/predict")
def predict(machine_id: int, data: PredictionRequest, db: Session = Depends(get_db)):
    try:
        result = service.predict(data.model_dump(exclude={"model"}), data.model)
    except FileLookupError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    recommendation = (
        "Résultat indicatif de simulation: faire vérifier les capteurs et demander l'avis de l'équipe maintenance. Ne pas arrêter ni piloter la machine sur la base de cette prédiction."
        if result["risk_level"] in {"HIGH", "CRITICAL"}
        else "Résultat indicatif uniquement: vérifier les mesures et suivre les procédures de maintenance approuvées. Cette prédiction ne remplace pas l'inspection."
    )
    prediction = AIPrediction(
        machine_id=machine_id,
        prediction_date=datetime.utcnow(),
        risk_score=result["risk_score"],
        risk_level=result["risk_level"],
        factors=json.dumps(result["contributing_variables"], ensure_ascii=False),
        recommendation=recommendation,
        data_source="USER_INPUT",
    )
    db.add(prediction)
    db.commit()
    return {
        **result,
        "recommendation": recommendation,
        "data_source": "USER_INPUT",
    }

@router.get("/status")
def model_status():
    models = []
    for name in ("random_forest", "decision_tree"):
        metadata_file = service.model_dir / f"{name}.json"
        if metadata_file.exists():
            models.append(json.loads(metadata_file.read_text(encoding="utf-8")))
    return {
        "trained_models": models,
        "demo_notice": "Aucune donnée capteur réelle n'est générée ni présentée comme réelle.",
        "supported_formats": ["CSV", "XLSX"],
    }

@router.get("/sensor-trends/{machine_id}")
def sensor_trends(machine_id: int, db: Session = Depends(get_db)):
    readings = db.query(SensorReading).filter(SensorReading.machine_id == machine_id).order_by(SensorReading.reading_date).all()
    return [
        {
            "date": reading.reading_date.isoformat(),
            "temperature": reading.temperature,
            "pressure": reading.pressure,
            "vibration": reading.vibration,
            "oil_condition": reading.oil_condition,
            "operating_hours": reading.operating_hours,
            "engine_load": reading.engine_load,
            "data_source": reading.data_source,
        }
        for reading in readings
    ]

@router.get("/predictions")
def predictions(db: Session = Depends(get_db)):
    return [{"id": p.id, "machine_id": p.machine_id, "prediction_date": p.prediction_date,
             "risk_score": p.risk_score, "risk_level": p.risk_level, "factors": p.factors,
             "recommendation": p.recommendation, "data_source": p.data_source}
            for p in db.query(AIPrediction).order_by(AIPrediction.prediction_date.desc()).all()]

