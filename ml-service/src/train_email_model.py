"""Train and evaluate the Email Phishing Detection TF-IDF + LogisticRegression model."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from src.email_features import clean_email_text

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "emails.csv"
MODEL_PATH = BASE_DIR / "models" / "email_model.joblib"
METRICS_PATH = BASE_DIR / "models" / "email_metrics.json"


def load_and_prepare_email_data(data_path: Path = DATA_PATH) -> tuple[pd.DataFrame, Dict[str, Any]]:
    """Load, clean, deduplicate, and encode the email dataset."""
    df = pd.read_csv(data_path)
    raw_rows = len(df)

    df = df.dropna(subset=["Email Text", "Email Type"]).copy()
    df["raw_text"] = df["Email Text"].astype(str).str.strip()
    df["Email Type"] = df["Email Type"].astype(str).str.strip()

    # Remove blank or placeholder "empty" emails
    df = df[(df["raw_text"] != "") & (df["raw_text"].str.lower() != "empty")]
    df = df[df["Email Type"].isin(["Safe Email", "Phishing Email"])]

    df["cleaned_text"] = df["raw_text"].map(clean_email_text)
    df = df[df["cleaned_text"] != ""]

    # Deduplicate by cleaned text to prevent train-test data leakage
    df = df.drop_duplicates(subset=["cleaned_text"]).reset_index(drop=True)

    df["target"] = (df["Email Type"] == "Phishing Email").astype(int)
    counts = df["Email Type"].value_counts().to_dict()

    stats = {
        "raw_rows": int(raw_rows),
        "clean_dedup_rows": int(len(df)),
        "safe_emails": int(counts.get("Safe Email", 0)),
        "phishing_emails": int(counts.get("Phishing Email", 0)),
    }
    return df, stats


def train_email_model(data_path: Path = DATA_PATH, model_path: Path = MODEL_PATH) -> Dict[str, Any]:
    """Train TF-IDF + LogisticRegression email classifier and save artifact."""
    df, data_stats = load_and_prepare_email_data(data_path)

    X = df["cleaned_text"].values
    y = df["target"].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )

    vectorizer = TfidfVectorizer(
        max_features=20_000,
        ngram_range=(1, 2),
        min_df=2,
        sublinear_tf=True,
        stop_words="english",
    )
    classifier = LogisticRegression(
        max_iter=1000,
        C=2.0,
        class_weight="balanced",
        random_state=42,
    )
    pipeline = Pipeline([("tfidf", vectorizer), ("clf", classifier)])
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)
    y_prob = pipeline.predict_proba(X_test)[:, 1]

    cm = confusion_matrix(y_test, y_pred)
    metrics = {
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred)), 4),
        "recall": round(float(recall_score(y_test, y_pred)), 4),
        "f1_score": round(float(f1_score(y_test, y_pred)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        "confusion_matrix": cm.tolist(),
        "train_size": int(len(X_train)),
        "test_size": int(len(X_test)),
        "data_stats": data_stats,
        "vocabulary_size": int(len(pipeline.named_steps["tfidf"].vocabulary_)),
    }

    model_path.parent.mkdir(parents=True, exist_ok=True)
    artifact = {
        "pipeline": pipeline,
        "vectorizer": pipeline.named_steps["tfidf"],
        "classifier": pipeline.named_steps["clf"],
        "metrics": metrics,
        "classes": ["Safe Email", "Phishing Email"],
    }
    joblib.dump(artifact, model_path, compress=3)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    print("=== Email Model Evaluation ===")
    print(f"Dataset Stats : {data_stats}")
    print(f"Train / Test  : {len(X_train)} / {len(X_test)}")
    print(f"Accuracy      : {metrics['accuracy']:.4f}")
    print(f"Precision     : {metrics['precision']:.4f}")
    print(f"Recall        : {metrics['recall']:.4f}")
    print(f"F1-Score      : {metrics['f1_score']:.4f}")
    print(f"ROC-AUC       : {metrics['roc_auc']:.4f}")
    print(f"Confusion Mtx : {metrics['confusion_matrix']}")
    print(f"Saved Model   : {model_path}")
    return metrics


if __name__ == "__main__":
    train_email_model()
