"""Flask test-client unit tests for PhishGuard AI ML API (ml-service/app.py)."""

import pytest

from app import create_app

TEST_API_KEY = "test-internal-key-for-pytest-only"


@pytest.fixture(scope="module")
def client():
    flask_app = create_app(
        {
            "TESTING": True,
            "ML_INTERNAL_API_KEY": TEST_API_KEY,
        }
    )
    with flask_app.test_client() as test_client:
        yield test_client


def _auth_headers():
    return {"X-API-Key": TEST_API_KEY}


def test_health_endpoint_is_public(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["success"] is True
    assert data["status"] == "ok"
    assert data["models_loaded"]["url_model"] is True
    assert data["models_loaded"]["email_model"] is True
    assert "timestamp" in data


def test_predict_endpoints_reject_missing_or_wrong_api_key(client):
    for endpoint, payload in (
        ("/predict/url", {"url": "https://example.com"}),
        ("/predict/email", {"subject": "Hello", "body": "Team update"}),
    ):
        missing = client.post(endpoint, json=payload)
        assert missing.status_code == 401
        assert missing.get_json()["success"] is False

        wrong = client.post(endpoint, json=payload, headers={"X-API-Key": "wrong-key"})
        assert wrong.status_code == 401
        assert wrong.get_json()["success"] is False


def test_predict_url_validation_errors(client):
    # Non-JSON / empty body
    resp_empty = client.post("/predict/url", data="not json", headers=_auth_headers())
    assert resp_empty.status_code == 400
    assert resp_empty.get_json()["success"] is False

    # Missing url field
    resp_missing = client.post("/predict/url", json={}, headers=_auth_headers())
    assert resp_missing.status_code == 400
    assert resp_missing.get_json()["success"] is False

    # Blank url string
    resp_blank = client.post("/predict/url", json={"url": "   "}, headers=_auth_headers())
    assert resp_blank.status_code == 400
    assert resp_blank.get_json()["success"] is False

    # Wrong type
    resp_type = client.post("/predict/url", json={"url": 12345}, headers=_auth_headers())
    assert resp_type.status_code == 400
    assert resp_type.get_json()["success"] is False


def test_predict_email_validation_errors(client):
    resp_empty = client.post("/predict/email", data="not json", headers=_auth_headers())
    assert resp_empty.status_code == 400
    assert resp_empty.get_json()["success"] is False

    resp_blank = client.post(
        "/predict/email",
        json={"subject": "  ", "body": ""},
        headers=_auth_headers(),
    )
    assert resp_blank.status_code == 400
    assert resp_blank.get_json()["success"] is False

    resp_type = client.post(
        "/predict/email",
        json={"subject": 999, "body": "valid"},
        headers=_auth_headers(),
    )
    assert resp_type.status_code == 400
    assert resp_type.get_json()["success"] is False


def test_predict_url_safe_and_phishing_with_shap(client):
    safe_resp = client.post(
        "/predict/url",
        json={"url": "https://www.wikipedia.org/wiki/Cybersecurity"},
        headers=_auth_headers(),
    )
    assert safe_resp.status_code == 200
    safe_data = safe_resp.get_json()
    assert safe_data["success"] is True
    assert safe_data["prediction"] in {"Safe", "Phishing"}
    assert 0.0 <= safe_data["phishing_probability"] <= 1.0
    assert "extracted_features" in safe_data
    assert "shap_explanation" in safe_data
    assert len(safe_data["shap_explanation"]["top_factors"]) > 0

    phish_resp = client.post(
        "/predict/url",
        json={"url": "http://192.168.10.55/paypal-login-verify@secure-update.tk/signin.php?id=99"},
        headers=_auth_headers(),
    )
    assert phish_resp.status_code == 200
    phish_data = phish_resp.get_json()
    assert phish_data["success"] is True
    assert phish_data["prediction"] == "Phishing"
    assert phish_data["phishing_probability"] >= 0.5
    assert phish_data["extracted_features"]["has_ip_address"] == 1
    assert phish_data["extracted_features"]["has_at_symbol"] == 1
    assert len(phish_data["shap_explanation"]["increasing_risk"]) > 0


def test_predict_email_safe_and_phishing_with_lime(client):
    safe_resp = client.post(
        "/predict/email",
        json={
            "subject": "Weekly Sprint Sync Notes",
            "body": "Hi everyone, attached are the notes from our Tuesday architecture meeting. See you Friday.",
            "sender": "alex@company.com",
            "reply_to": "alex@company.com",
        },
        headers=_auth_headers(),
    )
    assert safe_resp.status_code == 200
    safe_data = safe_resp.get_json()
    assert safe_data["success"] is True
    assert safe_data["prediction"] == "Safe Email"
    assert safe_data["phishing_probability"] < 0.5
    assert safe_data["heuristics"]["sender_reply_to_mismatch"] == 0
    assert len(safe_data["lime_explanation"]["top_tokens"]) > 0

    phish_resp = client.post(
        "/predict/email",
        json={
            "subject": "URGENT: Your Bank Account Has Been Suspended",
            "body": (
                "Immediate action required! Click https://bit.ly/verify-bank-now "
                "to verify your password and confirm billing details within 24 hours."
            ),
            "sender": "security@trusted-bank.com",
            "reply_to": "harvest@suspicious-domain.xyz",
        },
        headers=_auth_headers(),
    )
    assert phish_resp.status_code == 200
    phish_data = phish_resp.get_json()
    assert phish_data["success"] is True
    assert phish_data["prediction"] == "Phishing Email"
    assert phish_data["phishing_probability"] >= 0.5
    assert phish_data["heuristics"]["sender_reply_to_mismatch"] == 1
    assert phish_data["heuristics"]["suspicious_url_count"] >= 1
    assert len(phish_data["heuristics"]["heuristic_risk_flags"]) >= 3
    assert len(phish_data["lime_explanation"]["top_tokens"]) > 0


def test_graceful_handling_when_models_missing(tmp_path):
    broken_app = create_app(
        {
            "TESTING": True,
            "ML_INTERNAL_API_KEY": TEST_API_KEY,
            "URL_MODEL_PATH": str(tmp_path / "missing_url.joblib"),
            "EMAIL_MODEL_PATH": str(tmp_path / "missing_email.joblib"),
        }
    )
    with broken_app.test_client() as broken_client:
        health = broken_client.get("/health")
        assert health.status_code == 200
        h_data = health.get_json()
        assert h_data["status"] == "degraded"
        assert h_data["models_loaded"]["url_model"] is False
        assert h_data["models_loaded"]["email_model"] is False

        url_res = broken_client.post(
            "/predict/url",
            json={"url": "https://example.com"},
            headers=_auth_headers(),
        )
        assert url_res.status_code == 500
        assert url_res.get_json()["success"] is False
