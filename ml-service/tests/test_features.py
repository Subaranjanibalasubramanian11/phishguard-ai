"""Unit tests for static URL and Email feature extraction."""

from src.email_features import clean_email_text, extract_email_heuristics
from src.url_features import URL_FEATURE_NAMES, extract_url_features


def test_url_features_schema_and_safe_url():
    feats = extract_url_features("https://www.google.com/search?q=phishguard&lang=en")
    assert set(feats.keys()) == set(URL_FEATURE_NAMES)
    assert feats["uses_https"] == 1
    assert feats["has_ip_address"] == 0
    assert feats["has_at_symbol"] == 0
    assert feats["is_shortener"] == 0
    assert feats["query_param_count"] == 2
    assert feats["domain_length"] == len("www.google.com")


def test_url_features_phishing_indicators():
    suspicious_url = "http://192.168.1.45/login-verify@paypal-security.tk/update?id=1"
    feats = extract_url_features(suspicious_url)
    assert feats["uses_https"] == 0
    assert feats["has_ip_address"] == 1
    assert feats["has_at_symbol"] == 1
    assert feats["suspicious_keyword_count"] >= 3
    assert feats["digit_ratio"] > 0


def test_url_features_punycode_shortener_and_malformed_ipv6():
    puny = extract_url_features("https://xn--pypal-4ve.xyz/login")
    assert puny["has_punycode"] == 1
    assert puny["has_suspicious_tld"] == 1

    short = extract_url_features("https://bit.ly/3xYzAbc")
    assert short["is_shortener"] == 1

    malformed = extract_url_features("http://example.com/[broken-ipv6]/test")
    assert malformed["url_length"] > 0


def test_email_cleaning_and_heuristics():
    raw_email = (
        "<html><body><p>URGENT: Verify your bank account immediately! "
        "Click https://bit.ly/verify-now to avoid suspension.</p></body></html>"
    )
    cleaned = clean_email_text(raw_email)
    assert "<p>" not in cleaned
    assert "urgent" in cleaned
    assert "verify" in cleaned

    heuristics = extract_email_heuristics(
        raw_email,
        sender="Security Team <alerts@secure-bank.xyz>",
        reply_to="collector@gmail.com",
    )
    assert heuristics["embedded_url_count"] == 1
    assert heuristics["suspicious_url_count"] == 1
    assert heuristics["urgency_keyword_count"] >= 1
    assert heuristics["verification_keyword_count"] >= 1
    assert heuristics["banking_keyword_count"] >= 1
    assert heuristics["sender_reply_to_mismatch"] == 1
    assert len(heuristics["heuristic_risk_flags"]) >= 4
