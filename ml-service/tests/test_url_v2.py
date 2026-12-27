"""Tests for PhishGuard AI URL Model v2 integration, SHAP formatting, and optional trusted-domain guard."""

from pathlib import Path

import joblib
import pytest

from app import create_app
from src.url_features import URL_FEATURE_NAMES
from src.url_features_v2 import V2_FEATURE_NAMES, evaluate_trusted_domain_guard, extract_v2_features_dict

TEST_API_KEY = "test-internal-key-for-v2-pytest"
MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
URL_V2_MODEL_PATH = MODELS_DIR / "url_model_v2.joblib"


@pytest.fixture(scope="module")
def v2_client_guard_off():
    assert URL_V2_MODEL_PATH.exists(), "url_model_v2.joblib must exist for v2 tests"
    flask_app = create_app(
        {
            "TESTING": True,
            "ML_INTERNAL_API_KEY": TEST_API_KEY,
            "URL_MODEL_VERSION": "v2",
            "ENABLE_TRUSTED_DOMAIN_GUARD": False,
        }
    )
    with flask_app.test_client() as client:
        yield client


@pytest.fixture(scope="module")
def v2_client_guard_on():
    assert URL_V2_MODEL_PATH.exists(), "url_model_v2.joblib must exist for v2 tests"
    flask_app = create_app(
        {
            "TESTING": True,
            "ML_INTERNAL_API_KEY": TEST_API_KEY,
            "URL_MODEL_VERSION": "v2",
            "ENABLE_TRUSTED_DOMAIN_GUARD": True,
        }
    )
    with flask_app.test_client() as client:
        yield client


def _headers():
    return {"X-API-Key": TEST_API_KEY}


def test_v2_features_scheme_blind_and_offline():
    http_feats = extract_v2_features_dict("http://example.com/path/to/page?id=1")
    https_feats = extract_v2_features_dict("https://example.com/path/to/page?id=1")
    bare_feats = extract_v2_features_dict("example.com/path/to/page?id=1")
    assert set(http_feats.keys()) == set(V2_FEATURE_NAMES)
    assert http_feats == https_feats == bare_feats


def test_v2_artifact_loads_cleanly_without_custom_refs():
    art = joblib.load(URL_V2_MODEL_PATH)
    assert art["model_version"] == "v2"
    assert art["scheme_blind"] is True
    assert art["numeric_feature_names"] == V2_FEATURE_NAMES


def test_v2_health_and_predict_contract(v2_client_guard_off):
    health = v2_client_guard_off.get("/health").get_json()
    assert health["status"] == "ok"
    assert health["url_model_version"] == "v2"
    assert health["trusted_domain_guard_enabled"] is False
    assert health["models_loaded"]["url_model"] is True
    assert health["models_loaded"]["email_model"] is True

    safe_res = v2_client_guard_off.post(
        "/predict/url",
        json={"url": "https://en.wikipedia.org/wiki/Cybersecurity"},
        headers=_headers(),
    )
    assert safe_res.status_code == 200
    safe_data = safe_res.get_json()
    assert safe_data["success"] is True
    assert safe_data["prediction"] == "Safe"
    assert set(safe_data["extracted_features"].keys()) == set(URL_FEATURE_NAMES)
    assert safe_data["trusted_domain_guard"]["enabled"] is False
    assert safe_data["trusted_domain_guard"]["applied"] is False
    assert len(safe_data["shap_explanation"]["top_factors"]) > 0
    # Verify human-readable label formatting (raw ngram: prefix must be translated)
    for factor in safe_data["shap_explanation"]["top_factors"]:
        assert not factor["label"].startswith("ngram:")
        assert isinstance(factor["explanation"], str) and len(factor["explanation"]) > 5

    phish_res = v2_client_guard_off.post(
        "/predict/url",
        json={"url": "http://192.168.10.55/paypal-login-verify@secure-update.tk/signin.php?id=99"},
        headers=_headers(),
    )
    assert phish_res.status_code == 200
    phish_data = phish_res.get_json()
    assert phish_data["prediction"] == "Phishing"
    assert phish_data["phishing_probability"] >= 0.8


def test_trusted_domain_guard_rejects_spoofs():
    # Legitimate exact apex over HTTPS with clean query
    ok = evaluate_trusted_domain_guard("https://github.com/login")
    assert ok["eligible"] is True
    assert ok["apex_domain"] == "github.com"

    # Spoofing & bypass vectors that MUST be rejected
    spoof_urls = [
        "https://github.com.evil.xyz/login",
        "http://github.com/login",  # non-HTTPS
        "https://github.com@evil.com/login",
        "https://github.com%40evil.com/login",
        "https://github.com/login?next=https://evil.com",
        "https://github.com/login?redirect=/home&url=https://evil.com",
        "https://evil.github.io/login",  # shared UGC domain
        "https://sites.google.com/view/phish",  # shared UGC subdomain host
        "https://github.com:8443/login",  # non-default port
        "https://xn--pypal-4ve.com/login",  # punycode
        "https://192.168.1.50/login",  # IP host
    ]
    for bad_url in spoof_urls:
        res = evaluate_trusted_domain_guard(bad_url)
        assert res["eligible"] is False, f"Expected rejection for {bad_url}"


def test_v2_guard_on_adjusts_trusted_auth_while_preserving_raw_prob(v2_client_guard_on):
    res = v2_client_guard_on.post(
        "/predict/url",
        json={"url": "https://github.com/login"},
        headers=_headers(),
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["prediction"] == "Safe"
    assert data["phishing_probability"] <= 0.12
    assert data["raw_ml_probability"] >= 0.5
    assert data["trusted_domain_guard"]["applied"] is True
    assert "trusted-domain guard adjusted" in data["shap_explanation"]["summary"]

    # Spoofed URL must NOT be rescued when guard is ON
    spoof_res = v2_client_guard_on.post(
        "/predict/url",
        json={"url": "https://github.com.evil.xyz/login"},
        headers=_headers(),
    )
    assert spoof_res.status_code == 200
    spoof_data = spoof_res.get_json()
    assert spoof_data["trusted_domain_guard"]["applied"] is False
