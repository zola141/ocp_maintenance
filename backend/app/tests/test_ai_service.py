import pandas as pd
from app.services.ai_service import PredictiveMaintenanceService


def test_training_and_prediction(tmp_path):
    service = PredictiveMaintenanceService(str(tmp_path))
    df = pd.DataFrame({
        "temperature": [50, 51, 52, 90, 91, 92, 93, 94],
        "pressure": [100, 101, 102, 140, 142, 145, 146, 148],
        "vibration": [1, 1, 2, 8, 9, 10, 11, 12],
        "historical_failures": [0, 0, 0, 1, 1, 1, 1, 1],
    })
    trained = service.train(df, "historical_failures", "random_forest")
    assert trained["metrics"]["accuracy"] >= 0.0
    result = service.predict({
        "temperature": 92,
        "pressure": 145,
        "vibration": 10,
    })
    assert result["risk_level"] in {"LOW", "MEDIUM", "HIGH", "CRITICAL"}


def test_synthetic_history_trains_a_labeled_demo_model(tmp_path):
    service = PredictiveMaintenanceService(str(tmp_path))
    history = service.generate_demo_history()

    assert len(history) == 500
    assert set(history["historical_failures"].unique()) == {0, 1}
    assert history.equals(service.generate_demo_history())

    trained = service.train(
        history,
        "historical_failures",
        "random_forest",
        data_source="DEMO",
    )
    result = service.predict({
        "temperature": 85,
        "pressure": 150,
        "vibration": 7,
        "oil_condition": 40,
        "operating_hours": 12000,
        "engine_load": 75,
    })

    assert trained["data_source"] == "DEMO"
    assert result["model_data_source"] == "DEMO"


def test_default_demo_history_file_is_loadable_and_complete(tmp_path):
    service = PredictiveMaintenanceService(str(tmp_path))
    history = service.load_default_demo_history()

    assert len(history) == 500
    assert {
        "reading_date",
        "machine_code",
        "temperature",
        "pressure",
        "vibration",
        "oil_condition",
        "operating_hours",
        "engine_load",
        "historical_failures",
        "data_source",
    }.issubset(history.columns)
    assert set(history["data_source"].unique()) == {"DEMO"}
    assert set(history["historical_failures"].unique()) == {0, 1}


def test_analysis_detects_missing_and_outliers(tmp_path):
    service = PredictiveMaintenanceService(str(tmp_path))
    df = pd.DataFrame({
        "temperature": [50, 50, 50, 50, 500],
        "pressure": [100, 100, 100, 100, 100],
    })
    result = service.analyze(df)
    assert result["rows"] == 5
    assert "temperature" in result["outliers"]
