"""Integration unit tests for trained URL & Email models, SHAP, and LIME explainers."""

from pathlib import Path

import joblib
import pandas as pd
import pytest

from src.explainer import EmailLimeExplainer, URLShapExplainer
from src.url_features import URL_FEATURE_NAMES, extract_url_features

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
URL_MODEL_PATH = MODELS_DIR / "url_model.joblib"
EMAIL_MODEL_PATH = MODELS_DIR / "email_model.joblib"


@pytest.fixture(scope="module")
def url_explainer():
    assert URL_MODEL_PATH.exists(), "url_model.joblib must exist before running tests"
    return URLShapExplainer.from_file(URL_MODEL_PATH)


@pytest.fixture(scope="module")
def email_explainer():
    assert EMAIL_MODEL_PATH.exists(), "email_model.joblib must exist before running tests"
    return EmailLimeExplainer.from_file(EMAIL_MODEL_PATH)


def test_url_model_prediction_output():
    artifact = joblib.load(URL_MODEL_PATH)
    model = artifact["model"]
    feats = extract_url_features("http://login-verify-paypal.tk/secure/update?session=9912")
    df = pd.DataFrame([[feats[name] for name in URL_FEATURE_NAMES]], columns=URL_FEATURE_NAMES)
    probs = model.predict_proba(df)[0]
    assert len(probs) == 2
    assert 0.0 <= probs[1] <= 1.0
    assert abs((probs[0] + probs[1]) - 1.0) < 1e-6


def test_url_shap_explainer_output(url_explainer):
    result = url_explainer.explain(
        "http://192.168.0.10/paypal-login-verify/update-account.php?user=123",
        top_k=5,
    )
    assert result["prediction"] in {"Safe", "Phishing"}
    assert 0 <= result["risk_score"] <= 100
    assert 0.0 <= result["phishing_probability"] <= 1.0
    assert len(result["top_factors"]) > 0
    first = result["top_factors"][0]
    assert "feature" in first
    assert "shap_value" in first
    assert "explanation" in first and isinstance(first["explanation"], str)
    assert isinstance(result["summary"], str) and len(result["summary"]) > 10


def test_email_model_prediction_output():
    artifact = joblib.load(EMAIL_MODEL_PATH)
    pipeline = artifact["pipeline"]
    phishing_sample = (
        "urgent action required your bank account has been suspended click here "
        "to verify your password and confirm billing details immediately"
    )
    safe_sample = (
        "hi team attached are the meeting minutes from tuesday project review "
        "let me know if you have any feedback before friday"
    )
    probs_phish = pipeline.predict_proba([phishing_sample])[0][1]
    probs_safe = pipeline.predict_proba([safe_sample])[0][1]
    assert probs_phish > 0.5
    assert probs_safe < 0.5


def test_email_lime_explainer_output(email_explainer):
    sample_email = (
        "Urgent: Your PayPal account is suspended. Verify your password and "
        "banking credentials immediately at http://verify-account.xyz/login."
    )
    result = email_explainer.explain(
        sample_email,
        sender="alerts@verify-account.xyz",
        reply_to="attacker@mail.ru",
        num_features=6,
        num_samples=150,
    )
    assert result["prediction"] in {"Safe Email", "Phishing Email"}
    assert 0 <= result["risk_score"] <= 100
    assert 0.0 <= result["phishing_probability"] <= 1.0
    assert len(result["top_tokens"]) > 0
    token_entry = result["top_tokens"][0]
    assert "token" in token_entry
    assert "weight" in token_entry
    assert "explanation" in token_entry
    assert result["heuristics"]["sender_reply_to_mismatch"] == 1
    assert isinstance(result["summary"], str) and len(result["summary"]) > 10
