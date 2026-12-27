"""Flask ML & Explainable AI (XAI) API service for PhishGuard AI."""

from __future__ import annotations

import hmac
import logging
import os
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path
from typing import Any, Dict, Optional

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

from src.explainer import EmailLimeExplainer, URLShapExplainer

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"
DEFAULT_URL_MODEL_PATH = MODELS_DIR / "url_model.joblib"
DEFAULT_URL_V2_MODEL_PATH = MODELS_DIR / "url_model_v2.joblib"
DEFAULT_EMAIL_MODEL_PATH = MODELS_DIR / "email_model.joblib"

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("phishguard.ml_api")


def _parse_allowed_origins(raw_origins: str) -> list[str]:
    origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    return origins or ["http://localhost:5000"]


def create_app(test_config: Optional[Dict[str, Any]] = None) -> Flask:
    """Create and configure the Flask ML API application."""
    load_dotenv(BASE_DIR / ".env")

    app = Flask(__name__)
    app.config["JSON_SORT_KEYS"] = False
    app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024  # 1 MB request limit

    internal_api_key = os.getenv("ML_INTERNAL_API_KEY", "").strip()
    allowed_origins = _parse_allowed_origins(
        os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5000")
    )
    url_model_version = os.getenv("URL_MODEL_VERSION", "v1").strip().lower()
    if url_model_version not in {"v1", "v2"}:
        url_model_version = "v1"

    enable_trusted_guard = (
        os.getenv("ENABLE_TRUSTED_DOMAIN_GUARD", "false").strip().lower()
        in {"1", "true", "yes", "on"}
    )

    explicit_url_path = os.getenv("URL_MODEL_PATH", "").strip()
    if test_config and "URL_MODEL_VERSION" in test_config:
        cfg_ver = str(test_config["URL_MODEL_VERSION"]).strip().lower()
        if cfg_ver in {"v1", "v2"}:
            url_model_version = cfg_ver

    if test_config and "ENABLE_TRUSTED_DOMAIN_GUARD" in test_config:
        enable_trusted_guard = bool(test_config["ENABLE_TRUSTED_DOMAIN_GUARD"])

    if test_config and "URL_MODEL_PATH" in test_config:
        url_model_path = Path(test_config["URL_MODEL_PATH"])
    elif explicit_url_path:
        url_model_path = Path(explicit_url_path)
    else:
        url_model_path = (
            DEFAULT_URL_V2_MODEL_PATH if url_model_version == "v2" else DEFAULT_URL_MODEL_PATH
        )

    email_model_path = Path(os.getenv("EMAIL_MODEL_PATH", str(DEFAULT_EMAIL_MODEL_PATH)))

    if test_config:
        app.config.update(test_config)
        internal_api_key = str(test_config.get("ML_INTERNAL_API_KEY", internal_api_key)).strip()
        if "EMAIL_MODEL_PATH" in test_config:
            email_model_path = Path(test_config["EMAIL_MODEL_PATH"])

    CORS(app, resources={r"/*": {"origins": allowed_origins}})

    # Load ML models and XAI explainers once at startup
    url_explainer: Optional[URLShapExplainer] = None
    email_explainer: Optional[EmailLimeExplainer] = None
    load_errors: Dict[str, str] = {}

    try:
        if not url_model_path.exists():
            raise FileNotFoundError(f"Missing model file: {url_model_path.name}")
        url_explainer = URLShapExplainer.from_file(
            url_model_path,
            enable_trusted_domain_guard=enable_trusted_guard,
        )
        logger.info(
            "Loaded URL model (%s, guard=%s) and SHAP explainer from %s",
            url_explainer.model_version,
            enable_trusted_guard,
            url_model_path.name,
        )
    except Exception as exc:  # pragma: no cover - defensive startup handling
        load_errors["url_model"] = str(exc)
        logger.error("Failed to load URL model: %s", exc)

    try:
        if not email_model_path.exists():
            raise FileNotFoundError(f"Missing model file: {email_model_path.name}")
        email_explainer = EmailLimeExplainer.from_file(email_model_path)
        logger.info("Loaded Email model and LIME explainer from %s", email_model_path.name)
    except Exception as exc:  # pragma: no cover - defensive startup handling
        load_errors["email_model"] = str(exc)
        logger.error("Failed to load Email model: %s", exc)

    def require_api_key(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            provided_key = request.headers.get("X-API-Key", "")
            if (
                not internal_api_key
                or not provided_key
                or not hmac.compare_digest(provided_key, internal_api_key)
            ):
                return (
                    jsonify(
                        {
                            "success": False,
                            "error": "Unauthorized: valid X-API-Key header is required.",
                        }
                    ),
                    401,
                )
            return fn(*args, **kwargs)

        return wrapper

    @app.get("/health")
    def health():
        models_loaded = {
            "url_model": url_explainer is not None,
            "email_model": email_explainer is not None,
        }
        all_ok = all(models_loaded.values())
        return (
            jsonify(
                {
                    "success": True,
                    "status": "ok" if all_ok else "degraded",
                    "service": "phishguard-ml-service",
                    "url_model_version": (
                        url_explainer.model_version if url_explainer is not None else url_model_version
                    ),
                    "trusted_domain_guard_enabled": enable_trusted_guard,
                    "models_loaded": models_loaded,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            ),
            200,
        )

    @app.post("/predict/url")
    @require_api_key
    def predict_url():
        if url_explainer is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error": "URL prediction model is unavailable.",
                    }
                ),
                500,
            )

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error": "Request body must be a valid JSON object.",
                    }
                ),
                400,
            )

        raw_url = payload.get("url")
        if not isinstance(raw_url, str) or not raw_url.strip():
            return (
                jsonify(
                    {
                        "success": False,
                        "error": "Field 'url' is required and must be a non-empty string.",
                    }
                ),
                400,
            )

        cleaned_url = raw_url.strip()
        if len(cleaned_url) > 4096:
            return (
                jsonify(
                    {
                        "success": False,
                        "error": "Field 'url' exceeds maximum length of 4096 characters.",
                    }
                ),
                400,
            )

        try:
            explanation = url_explainer.explain(cleaned_url, top_k=5)
            return (
                jsonify(
                    {
                        "success": True,
                        "prediction": explanation["prediction"],
                        "phishing_probability": explanation["phishing_probability"],
                        "raw_ml_probability": explanation["raw_ml_probability"],
                        "risk_score": explanation["risk_score"],
                        "extracted_features": explanation["features"],
                        "trusted_domain_guard": explanation["trusted_domain_guard"],
                        "shap_explanation": {
                            "base_value": explanation["base_value"],
                            "summary": explanation["summary"],
                            "top_factors": explanation["top_factors"],
                            "increasing_risk": explanation["increasing_risk"],
                            "decreasing_risk": explanation["decreasing_risk"],
                        },
                    }
                ),
                200,
            )
        except Exception as exc:  # pragma: no cover
            logger.exception("Error during URL prediction")
            return (
                jsonify(
                    {
                        "success": False,
                        "error": f"Failed to analyze URL: {exc}",
                    }
                ),
                500,
            )

    @app.post("/predict/email")
    @require_api_key
    def predict_email():
        if email_explainer is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error": "Email prediction model is unavailable.",
                    }
                ),
                500,
            )

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error": "Request body must be a valid JSON object.",
                    }
                ),
                400,
            )

        subject = payload.get("subject", "")
        body = payload.get("body", "")
        sender = payload.get("sender", "")
        reply_to = payload.get("reply_to", "")

        for field_name, field_val in (
            ("subject", subject),
            ("body", body),
            ("sender", sender),
            ("reply_to", reply_to),
        ):
            if field_val is not None and not isinstance(field_val, str):
                return (
                    jsonify(
                        {
                            "success": False,
                            "error": f"Field '{field_name}' must be a string.",
                        }
                    ),
                    400,
                )

        subject_str = (subject or "").strip()
        body_str = (body or "").strip()
        sender_str = (sender or "").strip()
        reply_to_str = (reply_to or "").strip()

        if not subject_str and not body_str:
            return (
                jsonify(
                    {
                        "success": False,
                        "error": "At least one of 'subject' or 'body' must be non-empty.",
                    }
                ),
                400,
            )

        combined_text = f"{subject_str}\n\n{body_str}".strip()

        try:
            explanation = email_explainer.explain(
                combined_text,
                sender=sender_str,
                reply_to=reply_to_str,
                num_features=8,
                num_samples=300,
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "prediction": explanation["prediction"],
                        "phishing_probability": explanation["phishing_probability"],
                        "risk_score": explanation["risk_score"],
                        "heuristics": explanation["heuristics"],
                        "lime_explanation": {
                            "summary": explanation["summary"],
                            "top_tokens": explanation["top_tokens"],
                            "increasing_risk": explanation["increasing_risk"],
                            "decreasing_risk": explanation["decreasing_risk"],
                        },
                    }
                ),
                200,
            )
        except Exception as exc:  # pragma: no cover
            logger.exception("Error during Email prediction")
            return (
                jsonify(
                    {
                        "success": False,
                        "error": f"Failed to analyze email: {exc}",
                    }
                ),
                500,
            )

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"success": False, "error": "Endpoint not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_err):
        return jsonify({"success": False, "error": "Method not allowed."}), 405

    @app.errorhandler(500)
    def internal_error(_err):
        return jsonify({"success": False, "error": "Internal server error."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "5001"))
    app.run(host=host, port=port, debug=False)
