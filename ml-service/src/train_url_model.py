"""Train and evaluate the URL Phishing Detection RandomForest model with root-domain calibration."""

from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

from src.url_features import (
    SUSPICIOUS_KEYWORDS,
    SUSPICIOUS_TLDS,
    URL_FEATURE_NAMES,
    URL_SHORTENERS,
    _is_ip_host,
    _safe_parse_url,
    extract_url_features_batch,
)

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "urls.csv"
MODEL_PATH = BASE_DIR / "models" / "url_model.joblib"
METRICS_PATH = BASE_DIR / "models" / "url_metrics.json"

SAMPLE_PER_CLASS = 40_000  # 80,000 balanced stratified rows from urls.csv
CALIBRATED_ROOT_TARGET = 10_000  # Benign root/apex URLs (no-slash & trailing-slash) to balance urls.csv's inner-path skew

COMMON_BENIGN_TLDS = ("com", "org", "edu", "gov", "in", "net", "co.uk", "ac.in", "io")


def _extract_host(url: str) -> str:
    parsed = _safe_parse_url(url)
    try:
        return (parsed.hostname or "").lower()
    except ValueError:
        return ""


def _is_clean_benign_host(host: str, bad_hosts: set[str]) -> bool:
    if not host or "." not in host or len(host) < 4:
        return False
    if host in bad_hosts or _is_ip_host(host):
        return False
    core = host[4:] if host.startswith("www.") else host
    if core in URL_SHORTENERS or host in URL_SHORTENERS:
        return False
    if "xn--" in host:
        return False
    tld = core.split(".")[-1]
    if tld in SUSPICIOUS_TLDS:
        return False
    if any(kw in host for kw in SUSPICIOUS_KEYWORDS):
        return False
    return True


def _build_calibrated_benign_roots(
    good_urls: List[str],
    bad_hosts: set[str],
    excluded_hosts: set[str],
    target_count: int,
    seed: int,
) -> List[str]:
    """Generate realistic benign root/apex URLs from clean hosts in the training split."""
    rng = random.Random(seed)
    clean_hosts: List[str] = []
    seen = set()

    for url in good_urls:
        host = _extract_host(url)
        if host in seen or host in excluded_hosts:
            continue
        if _is_clean_benign_host(host, bad_hosts):
            seen.add(host)
            clean_hosts.append(host)

    # Also ensure diverse benign root patterns across .com, .org, .edu, .gov, .in, .net, etc.
    prioritized = [
        h for h in clean_hosts if any(h.endswith(f".{tld}") for tld in COMMON_BENIGN_TLDS)
    ]
    others = [h for h in clean_hosts if h not in set(prioritized)]
    rng.shuffle(prioritized)
    rng.shuffle(others)
    ordered_hosts = (prioritized + others)[:target_count]

    root_urls: List[str] = []
    for idx, host in enumerate(ordered_hosts):
        bare = host[4:] if host.startswith("www.") else host
        variant = idx % 6
        if variant == 0:
            root_urls.append(f"https://{host}")
        elif variant == 1:
            root_urls.append(f"https://{host}/")
        elif variant == 2:
            root_urls.append(f"https://www.{bare}")
        elif variant == 3:
            root_urls.append(f"https://www.{bare}/")
        elif variant == 4:
            root_urls.append(f"https://{bare}/")
        else:
            root_urls.append(bare)

    return root_urls


def _apply_realistic_scheme_mix(urls: List[str], https_ratio: float, seed: int) -> List[str]:
    """Normalize scheme bias in urls.csv (where schemes were stripped from nearly all rows)."""
    rng = random.Random(seed)
    out: List[str] = []
    for url in urls:
        lower = url.lower()
        if lower.startswith("http://") or lower.startswith("https://"):
            out.append(url)
        elif rng.random() < https_ratio:
            out.append(f"https://{url}")
        else:
            out.append(url)
    return out


def load_and_prepare_url_data(data_path: Path = DATA_PATH) -> tuple[pd.DataFrame, Dict[str, Any]]:
    """Load, clean, deduplicate, and balance the URL dataset."""
    df = pd.read_csv(data_path)
    raw_rows = len(df)

    df = df.dropna(subset=["URL", "Label"]).copy()
    df["URL"] = df["URL"].astype(str).str.strip()
    df["Label"] = df["Label"].astype(str).str.strip().str.lower()
    df = df[df["URL"] != ""]
    df = df[df["Label"].isin(["good", "bad"])]

    df = df.drop_duplicates(subset=["URL"]).reset_index(drop=True)
    dedup_rows = len(df)
    dedup_counts = df["Label"].value_counts().to_dict()

    good_df = df[df["Label"] == "good"]
    bad_df = df[df["Label"] == "bad"]
    n_per_class = min(SAMPLE_PER_CLASS, len(good_df), len(bad_df))

    sampled_df = pd.concat(
        [
            good_df.sample(n=n_per_class, random_state=42),
            bad_df.sample(n=n_per_class, random_state=42),
        ],
        ignore_index=True,
    ).sample(frac=1.0, random_state=42).reset_index(drop=True)

    sampled_df["target"] = (sampled_df["Label"] == "bad").astype(int)
    sampled_df["host"] = sampled_df["URL"].map(_extract_host)

    stats = {
        "raw_rows": int(raw_rows),
        "dedup_rows": int(dedup_rows),
        "dedup_good": int(dedup_counts.get("good", 0)),
        "dedup_bad": int(dedup_counts.get("bad", 0)),
        "sampled_rows": int(len(sampled_df)),
        "sampled_per_class": int(n_per_class),
    }
    return sampled_df, stats


def train_url_model(data_path: Path = DATA_PATH, model_path: Path = MODEL_PATH) -> Dict[str, Any]:
    """Train RandomForestClassifier on calibrated URL features and save model artifact."""
    df, data_stats = load_and_prepare_url_data(data_path)
    bad_hosts = set(df.loc[df["target"] == 1, "host"].tolist())

    # Split BEFORE root-domain calibration so test hosts never leak into training calibration
    train_df, test_df = train_test_split(
        df, test_size=0.20, stratify=df["target"], random_state=42
    )
    train_df = train_df.reset_index(drop=True)
    test_df = test_df.reset_index(drop=True)

    test_hosts = set(test_df["host"].tolist())
    train_hosts = set(train_df["host"].tolist())

    # Calibrate training set with benign root domains (from train hosts only) + realistic HTTPS mix
    train_good_urls = train_df.loc[train_df["target"] == 0, "URL"].tolist()
    train_bad_urls = train_df.loc[train_df["target"] == 1, "URL"].tolist()

    calibrated_train_roots = _build_calibrated_benign_roots(
        good_urls=train_good_urls,
        bad_hosts=bad_hosts,
        excluded_hosts=test_hosts,
        target_count=CALIBRATED_ROOT_TARGET,
        seed=42,
    )

    train_good_mixed = _apply_realistic_scheme_mix(train_good_urls, https_ratio=0.55, seed=101)
    train_bad_mixed = _apply_realistic_scheme_mix(train_bad_urls, https_ratio=0.40, seed=202)

    all_train_urls = train_good_mixed + calibrated_train_roots + train_bad_mixed
    all_train_labels = (
        [0] * len(train_good_mixed)
        + [0] * len(calibrated_train_roots)
        + [1] * len(train_bad_mixed)
    )

    # Also build a clean calibrated evaluation slice from held-out test hosts only
    test_good_urls = test_df.loc[test_df["target"] == 0, "URL"].tolist()
    test_bad_urls = test_df.loc[test_df["target"] == 1, "URL"].tolist()
    calibrated_test_roots = _build_calibrated_benign_roots(
        good_urls=test_good_urls,
        bad_hosts=bad_hosts,
        excluded_hosts=train_hosts,
        target_count=min(2_000, len(test_good_urls)),
        seed=99,
    )

    X_train = pd.DataFrame(extract_url_features_batch(all_train_urls), columns=URL_FEATURE_NAMES)
    y_train = np.asarray(all_train_labels, dtype=int)

    X_test_orig = pd.DataFrame(
        extract_url_features_batch(test_df["URL"].tolist()), columns=URL_FEATURE_NAMES
    )
    y_test_orig = test_df["target"].values

    cal_test_urls = test_df["URL"].tolist() + calibrated_test_roots
    y_test_cal = np.concatenate([y_test_orig, np.zeros(len(calibrated_test_roots), dtype=int)])
    X_test_cal = pd.DataFrame(extract_url_features_batch(cal_test_urls), columns=URL_FEATURE_NAMES)

    clf = RandomForestClassifier(
        n_estimators=180,
        max_depth=22,
        min_samples_split=5,
        min_samples_leaf=2,
        class_weight="balanced",
        n_jobs=-1,
        random_state=42,
    )
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test_orig)
    y_prob = clf.predict_proba(X_test_orig)[:, 1]
    cm = confusion_matrix(y_test_orig, y_pred)

    y_pred_cal = clf.predict(X_test_cal)
    y_prob_cal = clf.predict_proba(X_test_cal)[:, 1]
    cm_cal = confusion_matrix(y_test_cal, y_pred_cal)

    data_stats["calibrated_train_roots"] = int(len(calibrated_train_roots))
    data_stats["calibrated_test_roots"] = int(len(calibrated_test_roots))

    metrics = {
        "accuracy": round(float(accuracy_score(y_test_orig, y_pred)), 4),
        "precision": round(float(precision_score(y_test_orig, y_pred)), 4),
        "recall": round(float(recall_score(y_test_orig, y_pred)), 4),
        "f1_score": round(float(f1_score(y_test_orig, y_pred)), 4),
        "roc_auc": round(float(roc_auc_score(y_test_orig, y_prob)), 4),
        "confusion_matrix": cm.tolist(),
        "calibrated_test_metrics": {
            "test_size": int(len(y_test_cal)),
            "accuracy": round(float(accuracy_score(y_test_cal, y_pred_cal)), 4),
            "precision": round(float(precision_score(y_test_cal, y_pred_cal)), 4),
            "recall": round(float(recall_score(y_test_cal, y_pred_cal)), 4),
            "f1_score": round(float(f1_score(y_test_cal, y_pred_cal)), 4),
            "roc_auc": round(float(roc_auc_score(y_test_cal, y_prob_cal)), 4),
            "confusion_matrix": cm_cal.tolist(),
        },
        "train_size": int(len(X_train)),
        "test_size": int(len(X_test_orig)),
        "data_stats": data_stats,
        "feature_importances": {
            name: round(float(imp), 4)
            for name, imp in sorted(
                zip(URL_FEATURE_NAMES, clf.feature_importances_),
                key=lambda item: item[1],
                reverse=True,
            )
        },
    }

    model_path.parent.mkdir(parents=True, exist_ok=True)
    bg_sample = X_train.sample(n=min(100, len(X_train)), random_state=42).copy()

    artifact = {
        "model": clf,
        "feature_names": URL_FEATURE_NAMES,
        "background_sample": bg_sample,
        "metrics": metrics,
        "classes": ["Safe", "Phishing"],
    }
    joblib.dump(artifact, model_path, compress=3)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    print("=== Calibrated URL Model Evaluation ===")
    print(f"Dataset Stats : {data_stats}")
    print(f"Train / Test  : {len(X_train)} / {len(X_test_orig)} (Calibrated Test: {len(X_test_cal)})")
    print(f"[Original Test]   Acc={metrics['accuracy']:.4f} Prec={metrics['precision']:.4f} Rec={metrics['recall']:.4f} F1={metrics['f1_score']:.4f} AUC={metrics['roc_auc']:.4f}")
    cal = metrics["calibrated_test_metrics"]
    print(f"[Calibrated Test] Acc={cal['accuracy']:.4f} Prec={cal['precision']:.4f} Rec={cal['recall']:.4f} F1={cal['f1_score']:.4f} AUC={cal['roc_auc']:.4f}")
    print(f"Confusion Mtx (Orig): {metrics['confusion_matrix']}")
    print(f"Confusion Mtx (Cal) : {cal['confusion_matrix']}")
    print(f"Saved Model   : {model_path}")
    return metrics


if __name__ == "__main__":
    train_url_model()
