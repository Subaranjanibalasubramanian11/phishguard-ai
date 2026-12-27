"""Reproducible trainer for PhishGuard AI URL Model v2 (v2.3-B Scheme-Blind + LightGBM + Isotonic)."""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
import shap
import sklearn
from scipy.sparse import csr_matrix, hstack
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.frozen import FrozenEstimator
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit

from src.url_features import (
    SUSPICIOUS_KEYWORDS,
    SUSPICIOUS_TLDS,
    URL_SHORTENERS,
    _is_ip_host,
    _strip_scheme,
)
from src.url_features_v2 import (
    V2_FEATURE_NAMES,
    _extract_host,
    extract_registered_domain,
    extract_v2_numeric_matrix,
)

ML_SERVICE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = ML_SERVICE_DIR.parent
DEFAULT_URLS_CSV = ML_SERVICE_DIR / "data" / "urls.csv"
DEFAULT_EXT_CSV = PROJECT_ROOT / "experiments" / "url_v2" / "data" / "dataset2.csv"
DEFAULT_V2_MODEL_PATH = ML_SERVICE_DIR / "models" / "url_model_v2.joblib"
DEFAULT_V2_METRICS_PATH = ML_SERVICE_DIR / "models" / "url_metrics_v2.json"

COMMON_BENIGN_TLDS = ("com", "org", "edu", "gov", "in", "net", "co.uk", "ac.in", "io")

# Held-out sanity domains kept strictly excluded from external dataset ingestion
HELD_OUT_SANITY_DOMAINS = frozenset(
    {
        "google.com",
        "github.com",
        "gitlab.com",
        "microsoftonline.com",
        "linkedin.com",
        "paypal.com",
        "netflix.com",
        "amazon.in",
        "flipkart.com",
        "reddit.com",
        "instagram.com",
        "wikipedia.org",
        "stackoverflow.com",
        "python.org",
        "hdfcbank.com",
        "onlinesbi.sbi",
        "youtube.com",
        "microsoft.com",
        "cloudflare.com",
        "apple.com",
        "dropbox.com",
        "icicibank.com",
        "ebay.com",
        "nytimes.com",
        "amazon.com",
        "paypa1-verify-login.xyz",
        "192.168.1.50",
        "secure-check.tk",
        "secure-appleid-unlock.xyz",
        "bit.ly",
        "update-amazon-billing.ga",
        "verify-session.top",
        "evil-login-check.cf",
        "micros0ft-support-alert.icu",
        "xn--pypal-4ve.com",
        "203.0.113.45",
        "verify-netflix-payment.click",
    }
)


def _is_clean_benign_host(host: str, bad_reg_domains: set[str]) -> bool:
    if not host or "." not in host or len(host) < 4:
        return False
    if _is_ip_host(host):
        return False
    if extract_registered_domain(host) in bad_reg_domains:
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
    bad_reg_domains: set[str],
    excluded_reg_domains: set[str],
    target_count: int,
    seed: int,
) -> List[str]:
    rng = random.Random(seed)
    clean_hosts: List[str] = []
    seen = set()

    for url in good_urls:
        host = _extract_host(url)
        if not host or host in seen:
            continue
        if extract_registered_domain(host) in excluded_reg_domains:
            continue
        if _is_clean_benign_host(host, bad_reg_domains):
            seen.add(host)
            clean_hosts.append(host)

    prioritized = [
        h for h in clean_hosts if any(h.endswith(f".{tld}") for tld in COMMON_BENIGN_TLDS)
    ]
    prioritized_set = set(prioritized)
    others = [h for h in clean_hosts if h not in prioritized_set]
    rng.shuffle(prioritized)
    rng.shuffle(others)
    ordered = (prioritized + others)[:target_count]

    roots: List[str] = []
    for idx, host in enumerate(ordered):
        bare = host[4:] if host.startswith("www.") else host
        variant = idx % 6
        if variant == 0:
            roots.append(f"https://{host}")
        elif variant == 1:
            roots.append(f"https://{host}/")
        elif variant == 2:
            roots.append(f"https://www.{bare}")
        elif variant == 3:
            roots.append(f"https://www.{bare}/")
        elif variant == 4:
            roots.append(f"https://{bare}/")
        else:
            roots.append(bare)
    return roots


def train_url_model_v2(
    urls_csv: Path = DEFAULT_URLS_CSV,
    ext_csv: Path = DEFAULT_EXT_CSV,
    model_path: Path = DEFAULT_V2_MODEL_PATH,
    metrics_path: Path = DEFAULT_V2_METRICS_PATH,
) -> Dict[str, Any]:
    if not urls_csv.exists():
        raise FileNotFoundError(f"Primary URL dataset not found: {urls_csv}")
    if not ext_csv.exists():
        raise FileNotFoundError(
            f"External debiased dataset not found at '{ext_csv}'. "
            "Pass --ext-data <path-to-dataset2.csv> or place dataset2.csv at the default experiment location."
        )

    print(f"Loading primary dataset: {urls_csv}")
    u1 = pd.read_csv(urls_csv).dropna(subset=["URL", "Label"]).copy()
    u1["URL"] = u1["URL"].astype(str).str.strip()
    u1["Label"] = u1["Label"].astype(str).str.strip().str.lower()
    u1 = u1[(u1["URL"] != "") & (u1["Label"].isin(["good", "bad"]))]
    u1 = u1.drop_duplicates(subset=["URL"]).reset_index(drop=True)
    u1["target"] = (u1["Label"] == "bad").astype(np.int8)
    u1["reg_domain"] = u1["URL"].map(extract_registered_domain)
    u1["source"] = "urls_csv"

    print(f"Loading external dataset: {ext_csv}")
    d2 = pd.read_csv(ext_csv).dropna(subset=["URL", "Label"]).copy()
    d2["URL"] = d2["URL"].astype(str).str.strip()
    d2 = d2[d2["URL"] != ""].reset_index(drop=True)
    d2["target"] = d2["Label"].astype(np.int8)
    d2["reg_domain"] = d2["URL"].map(extract_registered_domain)

    # Strictly exclude sanity domains and deduplicate against urls.csv
    d2 = d2.loc[~d2["reg_domain"].isin(HELD_OUT_SANITY_DOMAINS)].copy()
    u1_stripped = set(u1["URL"].map(lambda x: _strip_scheme(x).lower()))
    d2["stripped_key"] = d2["URL"].map(lambda x: _strip_scheme(x).lower())
    d2 = d2.drop_duplicates(subset=["stripped_key"]).reset_index(drop=True)
    d2 = d2.loc[~d2["stripped_key"].isin(u1_stripped)].drop(columns=["stripped_key"]).reset_index(drop=True)
    d2["source"] = np.where(d2["target"] == 0, "ext_legit", "ext_phish")

    combined = pd.concat(
        [
            u1[["URL", "target", "reg_domain", "source"]],
            d2[["URL", "target", "reg_domain", "source"]],
        ],
        ignore_index=True,
    )

    gss1 = GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=42)
    train_idx, temp_idx = next(
        gss1.split(combined, combined["target"], groups=combined["reg_domain"])
    )
    train_df = combined.iloc[train_idx].reset_index(drop=True)
    temp_df = combined.iloc[temp_idx].reset_index(drop=True)

    gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=43)
    val_idx, test_idx = next(
        gss2.split(temp_df, temp_df["target"], groups=temp_df["reg_domain"])
    )
    val_df = temp_df.iloc[val_idx].reset_index(drop=True)
    test_df = temp_df.iloc[test_idx].reset_index(drop=True)

    train_regs = set(train_df["reg_domain"])
    val_regs = set(val_df["reg_domain"])
    test_regs = set(test_df["reg_domain"])
    assert len(train_regs & val_regs) == 0
    assert len(train_regs & test_regs) == 0
    assert len(val_regs & test_regs) == 0

    bad_reg_domains = set(combined.loc[combined["target"] == 1, "reg_domain"])

    def build_urls(df_slice: pd.DataFrame, excluded_regs: set[str], root_target: int, seed: int) -> Tuple[List[str], np.ndarray]:
        good_raw = df_slice.loc[df_slice["target"] == 0, "URL"].tolist()
        bad_raw = df_slice.loc[df_slice["target"] == 1, "URL"].tolist()
        roots = _build_calibrated_benign_roots(
            good_urls=good_raw,
            bad_reg_domains=bad_reg_domains,
            excluded_reg_domains=excluded_regs,
            target_count=root_target,
            seed=seed,
        )
        urls = good_raw + roots + bad_raw
        labels = np.asarray([0] * (len(good_raw) + len(roots)) + [1] * len(bad_raw), dtype=np.int8)
        return urls, labels

    train_urls, y_train = build_urls(train_df, val_regs | test_regs, 50_000, 142)
    val_urls, y_val = build_urls(val_df, train_regs | test_regs, 10_500, 242)

    test_u1_df = test_df[test_df["source"] == "urls_csv"]
    test_u1_urls, y_test_u1 = build_urls(test_u1_df, train_regs | val_regs, 9_500, 342)
    test_ext_legit_urls = test_df.loc[test_df["source"] == "ext_legit", "URL"].tolist()
    test_ext_phish_urls = test_df.loc[test_df["source"] == "ext_phish", "URL"].tolist()

    test_comb_urls = test_u1_urls + test_ext_legit_urls + test_ext_phish_urls
    y_test_comb = np.concatenate(
        [
            y_test_u1,
            np.zeros(len(test_ext_legit_urls), dtype=np.int8),
            np.ones(len(test_ext_phish_urls), dtype=np.int8),
        ]
    )

    print(f"Extracting 32 scheme-blind features (train={len(train_urls):,}, val={len(val_urls):,}, comb_test={len(test_comb_urls):,})...")
    X_tr_num = extract_v2_numeric_matrix(train_urls)
    X_val_num = extract_v2_numeric_matrix(val_urls)
    X_u1_num = extract_v2_numeric_matrix(test_u1_urls)
    X_ext_l_num = extract_v2_numeric_matrix(test_ext_legit_urls)
    X_ext_p_num = extract_v2_numeric_matrix(test_ext_phish_urls)
    X_comb_num = extract_v2_numeric_matrix(test_comb_urls)

    print("Fitting scheme-stripped Char TF-IDF (3-5, max_features=3000) on training split...")
    vectorizer = TfidfVectorizer(
        analyzer="char",
        ngram_range=(3, 5),
        max_features=3000,
        sublinear_tf=True,
        min_df=5,
        dtype=np.float32,
    )
    X_tr = hstack([csr_matrix(X_tr_num, dtype=np.float32), vectorizer.fit_transform([_strip_scheme(u).lower() for u in train_urls])], format="csr", dtype=np.float32)
    X_val = hstack([csr_matrix(X_val_num, dtype=np.float32), vectorizer.transform([_strip_scheme(u).lower() for u in val_urls])], format="csr", dtype=np.float32)
    X_u1 = hstack([csr_matrix(X_u1_num, dtype=np.float32), vectorizer.transform([_strip_scheme(u).lower() for u in test_u1_urls])], format="csr", dtype=np.float32)
    X_ext_l = hstack([csr_matrix(X_ext_l_num, dtype=np.float32), vectorizer.transform([_strip_scheme(u).lower() for u in test_ext_legit_urls])], format="csr", dtype=np.float32)
    X_ext_p = hstack([csr_matrix(X_ext_p_num, dtype=np.float32), vectorizer.transform([_strip_scheme(u).lower() for u in test_ext_phish_urls])], format="csr", dtype=np.float32)
    X_comb = hstack([csr_matrix(X_comb_num, dtype=np.float32), vectorizer.transform([_strip_scheme(u).lower() for u in test_comb_urls])], format="csr", dtype=np.float32)

    spw = float(np.sum(y_train == 0) / max(int(np.sum(y_train == 1)), 1))
    print(f"Training LightGBM v2.3-B under scikit-learn=={sklearn.__version__} (spw={spw:.3f})...")
    lgb_clf = lgb.LGBMClassifier(
        n_estimators=1000,
        learning_rate=0.08,
        num_leaves=63,
        max_bin=127,
        subsample=0.8,
        subsample_freq=1,
        colsample_bytree=0.8,
        scale_pos_weight=spw,
        force_col_wise=True,
        random_state=42,
        n_jobs=4,
        verbose=-1,
    )
    lgb_clf.fit(
        X_tr,
        y_train,
        eval_X=X_val,
        eval_y=y_val,
        eval_metric="binary_logloss",
        callbacks=[
            lgb.early_stopping(stopping_rounds=40, verbose=False),
            lgb.log_evaluation(period=100),
        ],
    )

    cal_model = CalibratedClassifierCV(FrozenEstimator(lgb_clf), method="isotonic").fit(X_val, y_val)

    u1_probs = cal_model.predict_proba(X_u1)[:, 1]
    u1_pred = (u1_probs >= 0.5).astype(np.int8)
    comb_probs = cal_model.predict_proba(X_comb)[:, 1]
    comb_pred = (comb_probs >= 0.5).astype(np.int8)
    ext_legit_pass = float(np.mean(cal_model.predict_proba(X_ext_l)[:, 1] < 0.5) * 100.0)
    ext_phish_rec = float(np.mean(cal_model.predict_proba(X_ext_p)[:, 1] >= 0.5) * 100.0)

    metrics = {
        "model_version": "v2",
        "architecture": "v2.3-B (Scheme-Blind + Context KW + Char TF-IDF + LightGBM + Isotonic)",
        "sklearn_version": sklearn.__version__,
        "lightgbm_version": lgb.__version__,
        "shap_version": shap.__version__,
        "urls_csv_test": {
            "test_size": int(len(y_test_u1)),
            "accuracy": round(float(accuracy_score(y_test_u1, u1_pred)), 4),
            "precision": round(float(precision_score(y_test_u1, u1_pred)), 4),
            "recall": round(float(recall_score(y_test_u1, u1_pred)), 4),
            "f1_score": round(float(f1_score(y_test_u1, u1_pred)), 4),
            "roc_auc": round(float(roc_auc_score(y_test_u1, u1_probs)), 4),
        },
        "combined_test": {
            "test_size": int(len(y_test_comb)),
            "accuracy": round(float(accuracy_score(y_test_comb, comb_pred)), 4),
            "precision": round(float(precision_score(y_test_comb, comb_pred)), 4),
            "recall": round(float(recall_score(y_test_comb, comb_pred)), 4),
            "f1_score": round(float(f1_score(y_test_comb, comb_pred)), 4),
            "roc_auc": round(float(roc_auc_score(y_test_comb, comb_probs)), 4),
            "confusion_matrix": confusion_matrix(y_test_comb, comb_pred).tolist(),
        },
        "external_legit_pass_pct": round(ext_legit_pass, 2),
        "external_phishtank_https_recall_pct": round(ext_phish_rec, 2),
    }

    model_path.parent.mkdir(parents=True, exist_ok=True)
    # Pure standard-library / sklearn / lightgbm objects only for CWD-independent joblib.load
    artifact = {
        "model_version": "v2",
        "model": cal_model,
        "base_estimator": lgb_clf,
        "vectorizer": vectorizer,
        "numeric_feature_names": list(V2_FEATURE_NAMES),
        "threshold": 0.5,
        "scheme_blind": True,
        "metrics": metrics,
        "classes": ["Safe", "Phishing"],
    }
    joblib.dump(artifact, model_path, compress=3)
    metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    print("=== Trained URL v2 Model (sklearn 1.9.1) ===")
    print(f"urls.csv Test  : {metrics['urls_csv_test']}")
    print(f"Combined Test  : {metrics['combined_test']}")
    print(f"Ext Legit Pass : {ext_legit_pass:.2f}% | Ext PhishTank HTTPS Rec: {ext_phish_rec:.2f}%")
    print(f"Saved Model    : {model_path}")
    return metrics


def main() -> None:
    parser = argparse.ArgumentParser(description="Train PhishGuard AI URL Model v2 (v2.3-B)")
    parser.add_argument("--urls-data", type=Path, default=DEFAULT_URLS_CSV)
    parser.add_argument("--ext-data", type=Path, default=DEFAULT_EXT_CSV)
    parser.add_argument("--model-out", type=Path, default=DEFAULT_V2_MODEL_PATH)
    parser.add_argument("--metrics-out", type=Path, default=DEFAULT_V2_METRICS_PATH)
    args = parser.parse_args()
    train_url_model_v2(
        urls_csv=args.urls_data,
        ext_csv=args.ext_data,
        model_path=args.model_out,
        metrics_path=args.metrics_out,
    )


if __name__ == "__main__":
    main()
