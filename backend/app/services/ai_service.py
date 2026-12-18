import io
import json
from pathlib import Path
from typing import Iterable

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier


FEATURE_COLUMNS = [
    "temperature",
    "pressure",
    "vibration",
    "oil_condition",
    "operating_hours",
    "engine_load",
]
TARGET_COLUMNS = ("failure", "historical_failures", "failed", "failure_risk")
DEFAULT_DEMO_HISTORY_PATH = (
    Path(__file__).resolve().parents[2] / "data" / "historique_capteurs_demo.csv"
)


class PredictiveMaintenanceService:
    def __init__(self, model_dir: str = "./ai_models"):
        self.model_dir = Path(model_dir)
        self.model_dir.mkdir(parents=True, exist_ok=True)

    def read_dataset(self, content: bytes, filename: str) -> pd.DataFrame:
        if filename.lower().endswith(".csv"):
            return pd.read_csv(io.BytesIO(content))
        if filename.lower().endswith(".xlsx"):
            return pd.read_excel(io.BytesIO(content))
        raise ValueError("Format attendu: CSV ou Excel")

    def clean(self, df: pd.DataFrame) -> pd.DataFrame:
        clean = df.copy()
        clean.columns = clean.columns.str.strip().str.lower()
        clean = clean.replace([float("inf"), float("-inf")], pd.NA)
        numeric = clean.select_dtypes(include="number").columns
        clean[numeric] = clean[numeric].fillna(clean[numeric].median())
        return clean

    def detect_outliers(self, df: pd.DataFrame) -> dict:
        outliers = {}
        for column in df.select_dtypes(include="number").columns:
            series = df[column].dropna()
            if series.empty:
                continue
            q1, q3 = series.quantile([0.25, 0.75])
            iqr = q3 - q1
            if iqr == 0:
                continue
            count = int(((series < q1 - 1.5 * iqr) | (series > q3 + 1.5 * iqr)).sum())
            if count:
                outliers[column] = count
        return outliers

    def analyze(self, df: pd.DataFrame) -> dict:
        clean = self.clean(df)
        numeric = clean.select_dtypes(include="number")
        correlation = numeric.corr(numeric_only=True).fillna(0)
        missing = clean.isna().sum()
        return {
            "rows": len(clean),
            "columns": list(clean.columns),
            "missing_values": {k: int(v) for k, v in missing.items() if v > 0},
            "outliers": self.detect_outliers(clean),
            "correlation": {
                column: {other: round(float(value), 4) for other, value in values.items()}
                for column, values in correlation.to_dict().items()
            },
            "statistics": {
                column: {
                    "mean": round(float(values["mean"]), 4),
                    "median": round(float(values["50%"]), 4),
                    "minimum": round(float(values["min"]), 4),
                    "maximum": round(float(values["max"]), 4),
                }
                for column, values in numeric.describe().transpose().iterrows()
            },
        }

    def generate_demo_history(self, rows: int = 500, seed: int = 42) -> pd.DataFrame:
        rng = np.random.default_rng(seed)
        history = pd.DataFrame({
            "temperature": rng.uniform(45, 105, rows),
            "pressure": rng.uniform(80, 190, rows),
            "vibration": rng.uniform(0.2, 10, rows),
            "oil_condition": rng.uniform(15, 100, rows),
            "operating_hours": rng.uniform(0, 30000, rows),
            "engine_load": rng.uniform(20, 100, rows),
        })
        risk_signal = (
            np.clip((history["temperature"] - 55) / 45, 0, 1) * 0.25
            + np.clip((history["pressure"] - 100) / 90, 0, 1) * 0.12
            + np.clip(history["vibration"] / 10, 0, 1) * 0.28
            + np.clip((70 - history["oil_condition"]) / 70, 0, 1) * 0.15
            + np.clip(history["operating_hours"] / 30000, 0, 1) * 0.10
            + np.clip(history["engine_load"] / 100, 0, 1) * 0.10
        )
        history["historical_failures"] = (
            risk_signal + rng.normal(0, 0.08, rows) > 0.47
        ).astype(int)
        return history

    def load_default_demo_history(self) -> pd.DataFrame:
        if not DEFAULT_DEMO_HISTORY_PATH.is_file():
            raise FileNotFoundError(
                f"Historique DEMO par défaut introuvable: {DEFAULT_DEMO_HISTORY_PATH}"
            )
        return pd.read_csv(DEFAULT_DEMO_HISTORY_PATH)

    def train(
        self,
        df: pd.DataFrame,
        target: str,
        model_name: str = "random_forest",
        data_source: str = "USER_PROVIDED",
    ) -> dict:
        clean = self.clean(df)
        target = target.lower()
        if target not in clean.columns:
            raise ValueError(f"Colonne cible introuvable: {target}")
        available = [column for column in FEATURE_COLUMNS if column in clean.columns]
        if len(available) < 2:
            raise ValueError("Au moins deux variables explicatives sont requises")

        y = pd.to_numeric(clean[target], errors="coerce")
        y = y.fillna(0)
        y = (y > 0).astype(int)
        X = clean[available].apply(pd.to_numeric, errors="coerce")
        if y.nunique() < 2:
            raise ValueError("La cible doit contenir au moins deux classes (0 et 1)")

        test_size = 0.25
        stratify = y if y.value_counts().min() >= 2 else None
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_size, random_state=42, stratify=stratify
        )

        classifier = (
            RandomForestClassifier(n_estimators=100, random_state=42, class_weight="balanced")
            if model_name == "random_forest"
            else DecisionTreeClassifier(random_state=42, max_depth=5, class_weight="balanced")
        )
        pipeline = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("classifier", classifier),
        ])
        pipeline.fit(X_train, y_train)

        predictions = pipeline.predict(X_test)
        probabilities = pipeline.predict_proba(X_test)[:, 1]
        metrics = {
            "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
            "precision": round(float(precision_score(y_test, predictions, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, predictions, zero_division=0)), 4),
            "f1": round(float(f1_score(y_test, predictions, zero_division=0)), 4),
        }
        if len(set(y_test)) == 2:
            metrics["roc_auc"] = round(float(roc_auc_score(y_test, probabilities)), 4)

        artifact = self.model_dir / f"{model_name}.joblib"
        joblib.dump({
            "pipeline": pipeline,
            "features": available,
            "target": target,
            "data_source": data_source,
        }, artifact)

        importance = pipeline.named_steps["classifier"].feature_importances_
        important_variables = [
            {"variable": variable, "importance": round(float(value), 4)}
            for variable, value in sorted(zip(available, importance), key=lambda item: item[1], reverse=True)
        ]
        metadata = {
            "model": model_name,
            "features": available,
            "target": target,
            "metrics": metrics,
            "important_variables": important_variables,
            "training_rows": len(X),
            "data_source": data_source,
        }
        (self.model_dir / f"{model_name}.json").write_text(json.dumps(metadata, ensure_ascii=False), encoding="utf-8")
        return metadata

    def predict(self, values: dict, model_name: str = "random_forest") -> dict:
        artifact = self.model_dir / f"{model_name}.joblib"
        if not artifact.exists():
            raise FileLookupError("Aucun modèle entraîné")
        payload = joblib.load(artifact)
        features = payload["features"]
        row = pd.DataFrame([{feature: float(values.get(feature, 0) or 0) for feature in features}])
        pipeline = payload["pipeline"]
        risk = float(pipeline.predict_proba(row)[0][1])
        level = "CRITICAL" if risk >= 0.8 else "HIGH" if risk >= 0.6 else "MEDIUM" if risk >= 0.35 else "LOW"
        coefficients = [
            {"variable": feature, "value": float(row.iloc[0][feature])}
            for feature in features
        ]
        return {
            "risk_score": round(risk, 4),
            "risk_level": level,
            "contributing_variables": coefficients,
            "model": model_name,
            "model_data_source": payload.get("data_source", "USER_PROVIDED"),
        }
