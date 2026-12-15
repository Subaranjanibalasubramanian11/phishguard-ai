"""Explainable AI (XAI) modules: SHAP for URL model and LIME for Email model."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
import shap
from lime.lime_text import LimeTextExplainer

from src.email_features import clean_email_text, extract_email_heuristics
from src.url_features import FEATURE_LABELS, URL_FEATURE_NAMES, extract_url_features

BINARY_FEATURES = frozenset(
    {
        "has_ip_address",
        "uses_https",
        "is_shortener",
        "has_punycode",
        "has_suspicious_tld",
        "has_at_symbol",
    }
)


def _format_feature_value(feature_name: str, value: float) -> str:
    if feature_name in BINARY_FEATURES:
        return "Yes" if int(round(value)) == 1 else "No"
    if feature_name == "digit_ratio":
        return f"{value:.1%}"
    if float(value).is_integer():
        return str(int(value))
    return f"{value:.3f}"


def _human_readable_shap_reason(feature_name: str, value: float, shap_val: float) -> str:
    label = FEATURE_LABELS.get(feature_name, feature_name)
    formatted_val = _format_feature_value(feature_name, value)
    direction = "increased phishing risk" if shap_val > 0 else "reduced phishing risk"
    return f"{label} ({formatted_val}) {direction} ({shap_val:+.3f})"


class URLShapExplainer:
    """Generates SHAP TreeExplainer explanations for the URL RandomForest model."""

    def __init__(self, artifact: Dict[str, Any]):
        self.model = artifact["model"]
        self.feature_names: List[str] = artifact.get("feature_names", URL_FEATURE_NAMES)
        self.explainer = shap.TreeExplainer(self.model)

    @classmethod
    def from_file(cls, model_path: Path) -> "URLShapExplainer":
        artifact = joblib.load(model_path)
        return cls(artifact)

    def _extract_positive_shap(self, shap_values: Any) -> np.ndarray:
        if isinstance(shap_values, list):
            return np.asarray(shap_values[1], dtype=float)[0]
        arr = np.asarray(shap_values, dtype=float)
        if arr.ndim == 3:
            return arr[0, :, 1]
        if arr.ndim == 2:
            return arr[0]
        raise ValueError(f"Unexpected SHAP output shape: {arr.shape}")

    def _extract_base_value(self) -> float:
        expected = self.explainer.expected_value
        arr = np.asarray(expected, dtype=float).ravel()
        if arr.size >= 2:
            return float(arr[1])
        return float(arr[0])

    def explain(self, url: str, top_k: int = 5) -> Dict[str, Any]:
        """Predict phishing probability and explain feature contributions via SHAP."""
        feats = extract_url_features(url)
        row = pd.DataFrame([[feats[name] for name in self.feature_names]], columns=self.feature_names)

        phish_prob = float(self.model.predict_proba(row)[0][1])
        raw_shap = self.explainer.shap_values(row)
        shap_vec = self._extract_positive_shap(raw_shap)
        base_val = self._extract_base_value()

        factors = []
        for name, sv in zip(self.feature_names, shap_vec):
            val = float(feats[name])
            sv_float = float(sv)
            factors.append(
                {
                    "feature": name,
                    "label": FEATURE_LABELS.get(name, name),
                    "value": val,
                    "display_value": _format_feature_value(name, val),
                    "shap_value": round(sv_float, 4),
                    "impact": "increases_risk" if sv_float > 0 else "decreases_risk",
                    "explanation": _human_readable_shap_reason(name, val, sv_float),
                }
            )

        increasing = sorted(
            [f for f in factors if f["shap_value"] > 0],
            key=lambda x: x["shap_value"],
            reverse=True,
        )[:top_k]
        decreasing = sorted(
            [f for f in factors if f["shap_value"] < 0],
            key=lambda x: x["shap_value"],
        )[:top_k]
        top_factors = sorted(factors, key=lambda x: abs(x["shap_value"]), reverse=True)[:top_k]

        if phish_prob >= 0.5 and increasing:
            top_names = ", ".join(f["label"].lower() for f in increasing[:3])
            summary = f"Flagged as likely phishing ({phish_prob:.1%} confidence), driven primarily by {top_names}."
        elif decreasing:
            top_names = ", ".join(f["label"].lower() for f in decreasing[:3])
            summary = f"Classified as likely safe ({1 - phish_prob:.1%} confidence), supported by {top_names}."
        else:
            summary = f"URL risk probability assessed at {phish_prob:.1%}."

        return {
            "url": url,
            "prediction": "Phishing" if phish_prob >= 0.5 else "Safe",
            "phishing_probability": round(phish_prob, 4),
            "risk_score": int(round(phish_prob * 100)),
            "base_value": round(base_val, 4),
            "features": feats,
            "top_factors": top_factors,
            "increasing_risk": increasing,
            "decreasing_risk": decreasing,
            "summary": summary,
        }


class EmailLimeExplainer:
    """Generates LIME text explanations + structural heuristics for the Email model."""

    def __init__(self, artifact: Dict[str, Any]):
        self.pipeline = artifact["pipeline"]
        self.explainer = LimeTextExplainer(
            class_names=["Safe Email", "Phishing Email"],
            random_state=42,
        )

    @classmethod
    def from_file(cls, model_path: Path) -> "EmailLimeExplainer":
        artifact = joblib.load(model_path)
        return cls(artifact)

    def _predict_proba_texts(self, texts: List[str]) -> np.ndarray:
        cleaned = [clean_email_text(t) for t in texts]
        return self.pipeline.predict_proba(cleaned)

    def explain(
        self,
        email_text: str,
        sender: str = "",
        reply_to: str = "",
        num_features: int = 8,
        num_samples: int = 400,
    ) -> Dict[str, Any]:
        """Predict email phishing probability and return LIME token weights + heuristics."""
        raw_text = "" if email_text is None else str(email_text)
        cleaned = clean_email_text(raw_text)
        heuristics = extract_email_heuristics(raw_text, sender=sender, reply_to=reply_to)

        if not cleaned:
            return {
                "prediction": "Safe Email",
                "phishing_probability": 0.0,
                "risk_score": 0,
                "top_tokens": [],
                "increasing_risk": [],
                "decreasing_risk": [],
                "heuristics": heuristics,
                "summary": "No readable email content was provided.",
            }

        phish_prob = float(self._predict_proba_texts([raw_text])[0][1])

        tokens_list: List[Dict[str, Any]] = []
        # LIME needs at least 1 word token to perturb meaningfully
        if len(cleaned.split()) >= 1:
            exp = self.explainer.explain_instance(
                cleaned,
                self._predict_proba_texts,
                num_features=num_features,
                num_samples=num_samples,
                labels=(1,),
            )
            for token, weight in exp.as_list(label=1):
                w = float(weight)
                direction = "increases_risk" if w > 0 else "decreases_risk"
                reason = (
                    f"Word '{token}' increased phishing likelihood ({w:+.3f})"
                    if w > 0
                    else f"Word '{token}' supported safe classification ({w:+.3f})"
                )
                tokens_list.append(
                    {
                        "token": token,
                        "weight": round(w, 4),
                        "impact": direction,
                        "explanation": reason,
                    }
                )

        increasing = sorted(
            [t for t in tokens_list if t["weight"] > 0],
            key=lambda x: x["weight"],
            reverse=True,
        )
        decreasing = sorted(
            [t for t in tokens_list if t["weight"] < 0],
            key=lambda x: x["weight"],
        )

        if phish_prob >= 0.5 and increasing:
            top_words = ", ".join(f"'{t['token']}'" for t in increasing[:4])
            summary = f"Flagged as likely phishing email ({phish_prob:.1%} confidence) due to suspicious terms such as {top_words}."
        elif decreasing:
            top_words = ", ".join(f"'{t['token']}'" for t in decreasing[:4])
            summary = f"Classified as likely safe email ({1 - phish_prob:.1%} confidence); words like {top_words} lowered risk."
        else:
            summary = f"Email phishing probability assessed at {phish_prob:.1%}."

        return {
            "prediction": "Phishing Email" if phish_prob >= 0.5 else "Safe Email",
            "phishing_probability": round(phish_prob, 4),
            "risk_score": int(round(phish_prob * 100)),
            "top_tokens": tokens_list,
            "increasing_risk": increasing,
            "decreasing_risk": decreasing,
            "heuristics": heuristics,
            "summary": summary,
        }
