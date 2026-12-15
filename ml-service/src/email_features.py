"""Email text preprocessing and structural/header heuristic extraction."""

from __future__ import annotations

import re
from typing import Any, Dict, List

from src.url_features import extract_url_features

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_URL_RE = re.compile(r"(?:https?://|www\.)[^\s<>\"'\)\]]+", re.IGNORECASE)
_WHITESPACE_RE = re.compile(r"\s+")
_NON_ASCII_CTRL_RE = re.compile(r"[\x00-\x1f\x7f]+")
_EMAIL_ADDR_RE = re.compile(r"[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})")
_FROM_LINE_RE = re.compile(r"(?:^|\n)\s*from\s*:\s*([^\n]+)", re.IGNORECASE)
_REPLY_TO_LINE_RE = re.compile(r"(?:^|\n)\s*reply-to\s*:\s*([^\n]+)", re.IGNORECASE)

URGENCY_KEYWORDS = (
    "urgent",
    "immediately",
    "action required",
    "suspended",
    "suspend",
    "expire",
    "expires",
    "24 hours",
    "48 hours",
    "limited time",
    "act now",
    "final notice",
    "warning",
    "unauthorized",
    "locked",
    "deactivated",
)

VERIFICATION_KEYWORDS = (
    "verify",
    "verification",
    "confirm",
    "validate",
    "authenticate",
    "update your account",
    "reset password",
    "password",
    "credentials",
    "login",
    "sign in",
    "click here",
    "identity",
)

BANKING_KEYWORDS = (
    "bank",
    "banking",
    "account",
    "invoice",
    "payment",
    "wire transfer",
    "transaction",
    "billing",
    "paypal",
    "refund",
    "credit card",
    "debit card",
    "tax",
    "irs",
    "atm",
)


def clean_email_text(text: str) -> str:
    """Clean and normalize email text while keeping meaningful security cues."""
    if text is None:
        return ""
    cleaned = str(text)
    cleaned = _HTML_TAG_RE.sub(" ", cleaned)
    cleaned = _NON_ASCII_CTRL_RE.sub(" ", cleaned)
    cleaned = cleaned.lower()
    # Keep alphanumeric characters, URL/email punctuation, and currency symbols
    cleaned = re.sub(r"[^a-z0-9@._:/?\-=&%$!\s]", " ", cleaned)
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    return cleaned


def _extract_domain(address_or_header: str) -> str:
    if not address_or_header:
        return ""
    match = _EMAIL_ADDR_RE.search(address_or_header.strip().lower())
    if match:
        return match.group(1)
    # Fallback if caller passed bare domain
    raw = address_or_header.strip().lower()
    if "@" in raw:
        return raw.split("@", 1)[1].strip("> ")
    return ""


def _find_matching_keywords(lower_text: str, keywords: tuple[str, ...]) -> List[str]:
    found: List[str] = []
    for kw in keywords:
        pattern = r"\b" + re.escape(kw) + r"\b"
        if re.search(pattern, lower_text):
            found.append(kw)
    return found


def extract_email_heuristics(
    text: str,
    sender: str = "",
    reply_to: str = "",
) -> Dict[str, Any]:
    """Extract structural, keyword, embedded-URL, and header mismatch heuristics."""
    raw = "" if text is None else str(text)
    lower_text = raw.lower()

    # Extract URLs embedded in email body
    embedded_urls = list(dict.fromkeys(_URL_RE.findall(raw)))
    suspicious_urls: List[str] = []
    for url in embedded_urls:
        feats = extract_url_features(url)
        if (
            feats["has_ip_address"]
            or feats["is_shortener"]
            or feats["has_punycode"]
            or feats["has_suspicious_tld"]
            or feats["has_at_symbol"]
            or feats["suspicious_keyword_count"] >= 2
        ):
            suspicious_urls.append(url)

    urgency_found = _find_matching_keywords(lower_text, URGENCY_KEYWORDS)
    verification_found = _find_matching_keywords(lower_text, VERIFICATION_KEYWORDS)
    banking_found = _find_matching_keywords(lower_text, BANKING_KEYWORDS)

    # Resolve sender and reply-to from explicit inputs or inline email headers
    effective_sender = sender
    if not effective_sender:
        from_match = _FROM_LINE_RE.search(raw)
        if from_match:
            effective_sender = from_match.group(1)

    effective_reply_to = reply_to
    if not effective_reply_to:
        reply_match = _REPLY_TO_LINE_RE.search(raw)
        if reply_match:
            effective_reply_to = reply_match.group(1)

    sender_domain = _extract_domain(effective_sender)
    reply_to_domain = _extract_domain(effective_reply_to)
    sender_reply_to_mismatch = (
        1
        if sender_domain and reply_to_domain and sender_domain != reply_to_domain
        else 0
    )

    risk_flags: List[str] = []
    if sender_reply_to_mismatch:
        risk_flags.append(
            f"Sender domain ({sender_domain}) differs from Reply-To domain ({reply_to_domain})."
        )
    if suspicious_urls:
        risk_flags.append(
            f"Contains {len(suspicious_urls)} suspicious embedded URL(s)."
        )
    if urgency_found:
        risk_flags.append(
            f"Contains urgency language ({', '.join(urgency_found[:4])})."
        )
    if verification_found:
        risk_flags.append(
            f"Requests account/credential verification ({', '.join(verification_found[:4])})."
        )
    if banking_found:
        risk_flags.append(
            f"References financial or billing terms ({', '.join(banking_found[:4])})."
        )

    return {
        "embedded_url_count": len(embedded_urls),
        "suspicious_url_count": len(suspicious_urls),
        "suspicious_urls": suspicious_urls[:5],
        "urgency_keyword_count": len(urgency_found),
        "urgency_keywords_found": urgency_found,
        "verification_keyword_count": len(verification_found),
        "verification_keywords_found": verification_found,
        "banking_keyword_count": len(banking_found),
        "banking_keywords_found": banking_found,
        "sender_domain": sender_domain,
        "reply_to_domain": reply_to_domain,
        "sender_reply_to_mismatch": sender_reply_to_mismatch,
        "heuristic_risk_flags": risk_flags,
    }
