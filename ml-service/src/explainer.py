"""Explainable AI (XAI) modules: SHAP for URL models (v1 & v2) and LIME for Email model."""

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
from src.url_features_v2 import (
    V2_BINARY_FEATURES,
    V2_FEATURE_NAMES,
    V2_PERCENT_FEATURES,
    build_v2_feature_matrix,
    evaluate_trusted_domain_guard,
    extract_v2_features_dict,
    format_v2_feature_label,
)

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


def _format_feature_value(feature_name: str, value: float, is_v2: bool = False) -> str:
    if is_v2:
        if feature_name.startswith("ngram:"):
            return f"Present ({value:.2f})"
        if feature_name in V2_BINARY_FEATURES:
            return "Yes" if int(round(value)) == 1 else "No"
        if feature_name in V2_PERCENT_FEATURES:
            return f"{value:.1%}"
        if float(value).is_integer():
            return str(int(value))
        return f"{value:.3f}"

    if feature_name in BINARY_FEATURES:
        return "Yes" if int(round(value)) == 1 else "No"
    if feature_name == "digit_ratio":
        return f"{value:.1%}"
    if float(value).is_integer():
        return str(int(value))
    return f"{value:.3f}"


def _human_readable_shap_reason(
    feature_name: str, value: float, shap_val: float, is_v2: bool = False
) -> str:
    label = format_v2_feature_label(feature_name) if is_v2 else FEATURE_LABELS.get(feature_name, feature_name)
    formatted_val = _format_feature_value(feature_name, value, is_v2=is_v2)
    direction = "increased phishing risk" if shap_val > 0 else "reduced phishing risk"
    return f"{label} ({formatted_val}) {direction} ({shap_val:+.3f})"


class URLShapExplainer:
    """Generates SHAP TreeExplainer explanations for URL v1 (RF) and v2 (LightGBM+Isotonic) models."""

    def __init__(self, artifact: Dict[str, Any], enable_trusted_domain_guard: bool = False):
        self.model = artifact["model"]
        self.enable_trusted_domain_guard = bool(enable_trusted_domain_guard)
        self.is_v2 = (
            artifact.get("model_version") == "v2"
            or ("vectorizer" in artifact and "base_estimator" in artifact)
        )

        if self.is_v2:
            self.model_version = "v2"
            self.base_estimator = artifact["base_estimator"]
            self.vectorizer = artifact["vectorizer"]
            self.numeric_names: List[str] = list(artifact.get("numeric_feature_names", V2_FEATURE_NAMES))
            self.threshold = float(artifact.get("threshold", 0.5))
            self.tfidf_names: List[str] = [
                f"ngram:{tok}" for tok in self.vectorizer.get_feature_names_out()
            ]
            self.all_feature_names: List[str] = self.numeric_names + self.tfidf_names
            self.explainer = shap.TreeExplainer(self.base_estimator)
        else:
            self.model_version = "v1"
            self.feature_names: List[str] = artifact.get("feature_names", URL_FEATURE_NAMES)
            self.threshold = 0.5
            self.explainer = shap.TreeExplainer(self.model)

    @classmethod
    def from_file(
        cls, model_path: Path, enable_trusted_domain_guard: bool = False
    ) -> "URLShapExplainer":
        artifact = joblib.load(model_path)
        return cls(artifact, enable_trusted_domain_guard=enable_trusted_domain_guard)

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

    def _apply_optional_guard(
        self, url: str, raw_prob: float
    ) -> tuple[float, Dict[str, Any]]:
        if not self.enable_trusted_domain_guard:
            return raw_prob, {
                "enabled": False,
                "applied": False,
                "apex_domain": "",
                "reason": "Trusted-domain guard disabled.",
                "raw_ml_probability": round(raw_prob, 4),
            }

        guard = evaluate_trusted_domain_guard(url)
        if guard["eligible"] and raw_prob >= self.threshold:
            guarded_prob = min(raw_prob, 0.12)
            return guarded_prob, {
                "enabled": True,
                "applied": True,
                "apex_domain": guard["apex_domain"],
                "reason": guard["reason"],
                "raw_ml_probability": round(raw_prob, 4),
            }

        return raw_prob, {
            "enabled": True,
            "applied": False,
            "apex_domain": guard.get("apex_domain", ""),
            "reason": guard.get("reason", ""),
            "raw_ml_probability": round(raw_prob, 4),
        }

    def explain(self, url: str, top_k: int = 5) -> Dict[str, Any]:
        """Predict phishing probability and explain feature contributions via SHAP."""
        v1_feats = extract_url_features(url)

        if self.is_v2:
            v2_dict = extract_v2_features_dict(url)
            X_csr = build_v2_feature_matrix([url], self.vectorizer, self.numeric_names)
            raw_prob = float(self.model.predict_proba(X_csr)[0][1])
            X_dense = X_csr.toarray().astype(np.float32)
            raw_shap = self.explainer.shap_values(X_dense)
            shap_vec = self._extract_positive_shap(raw_shap)
            base_val = self._extract_base_value()

            factors = []
            num_count = len(self.numeric_names)
            for idx, (name, sv) in enumerate(zip(self.all_feature_names, shap_vec)):
                val = float(v2_dict[name]) if idx < num_count else float(X_dense[0, idx])
                # Skip absent char n-grams to keep SHAP explanations concise & relevant
                if idx >= num_count and val <= 0.0:
                    continue
                sv_float = float(sv)
                factors.append(
                    {
                        "feature": name,
                        "label": format_v2_feature_label(name),
                        "value": round(val, 4),
                        "display_value": _format_feature_value(name, val, is_v2=True),
                        "shap_value": round(sv_float, 4),
                        "impact": "increases_risk" if sv_float > 0 else "decreases_risk",
                        "explanation": _human_readable_shap_reason(name, val, sv_float, is_v2=True),
                    }
                )
        else:
            row = pd.DataFrame(
                [[v1_feats[name] for name in self.feature_names]], columns=self.feature_names
            )
            raw_prob = float(self.model.predict_proba(row)[0][1])
            raw_shap = self.explainer.shap_values(row)
            shap_vec = self._extract_positive_shap(raw_shap)
            base_val = self._extract_base_value()

            factors = []
            for name, sv in zip(self.feature_names, shap_vec):
                val = float(v1_feats[name])
                sv_float = float(sv)
                factors.append(
                    {
                        "feature": name,
                        "label": FEATURE_LABELS.get(name, name),
                        "value": val,
                        "display_value": _format_feature_value(name, val, is_v2=False),
                        "shap_value": round(sv_float, 4),
                        "impact": "increases_risk" if sv_float > 0 else "decreases_risk",
                        "explanation": _human_readable_shap_reason(name, val, sv_float, is_v2=False),
                    }
                )

        effective_prob, guard_meta = self._apply_optional_guard(url, raw_prob)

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

        if guard_meta["applied"]:
            summary = (
                f"Classified as likely safe ({1 - effective_prob:.1%} confidence); "
                f"trusted-domain guard adjusted the runtime alert for verified apex domain "
                f"'{guard_meta['apex_domain']}' (raw ML probability: {raw_prob:.1%})."
            )
        elif effective_prob >= self.threshold and increasing:
            top_names = ", ".join(f["label"].lower() for f in increasing[:3])
            summary = f"Flagged as likely phishing ({effective_prob:.1%} confidence), driven primarily by {top_names}."
        elif decreasing:
            top_names = ", ".join(f["label"].lower() for f in decreasing[:3])
            summary = f"Classified as likely safe ({1 - effective_prob:.1%} confidence), supported by {top_names}."
        else:
            summary = f"URL risk probability assessed at {effective_prob:.1%}."

        return {
            "url": url,
            "prediction": "Phishing" if effective_prob >= self.threshold else "Safe",
            "phishing_probability": round(effective_prob, 4),
            "raw_ml_probability": round(raw_prob, 4),
            "risk_score": int(round(effective_prob * 100)),
            "base_value": round(base_val, 4),
            "features": v1_feats,
            "top_factors": top_factors,
            "increasing_risk": increasing,
            "decreasing_risk": decreasing,
            "summary": summary,
            "trusted_domain_guard": guard_meta,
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
