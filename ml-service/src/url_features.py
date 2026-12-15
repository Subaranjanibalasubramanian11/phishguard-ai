"""Static lexical and structural feature extraction for URLs (no live HTTP requests)."""

from __future__ import annotations

import ipaddress
import re
from typing import Dict, List
from urllib.parse import parse_qs, urlparse

URL_FEATURE_NAMES: List[str] = [
    "url_length",
    "domain_length",
    "dot_count",
    "subdomain_count",
    "hyphen_count",
    "special_char_count",
    "has_ip_address",
    "uses_https",
    "suspicious_keyword_count",
    "is_shortener",
    "has_punycode",
    "has_suspicious_tld",
    "has_at_symbol",
    "digit_ratio",
    "path_length",
    "query_param_count",
]

FEATURE_LABELS: Dict[str, str] = {
    "url_length": "Total URL length",
    "domain_length": "Domain name length",
    "dot_count": "Number of dots in URL",
    "subdomain_count": "Number of subdomains",
    "hyphen_count": "Number of hyphens (-)",
    "special_char_count": "Special symbol count",
    "has_ip_address": "Raw IP address used instead of domain",
    "uses_https": "HTTPS protocol indicator",
    "suspicious_keyword_count": "Suspicious phishing keywords in URL",
    "is_shortener": "URL shortener service detected",
    "has_punycode": "Punycode (xn--) domain encoding",
    "has_suspicious_tld": "High-risk top-level domain (TLD)",
    "has_at_symbol": "'@' symbol present in URL",
    "digit_ratio": "Proportion of numeric digits in URL",
    "path_length": "URL path length",
    "query_param_count": "Number of query parameters",
}

SUSPICIOUS_KEYWORDS = (
    "login",
    "signin",
    "sign-in",
    "verify",
    "verification",
    "update",
    "secure",
    "account",
    "banking",
    "confirm",
    "paypal",
    "webscr",
    "ebayisapi",
    "wp-admin",
    "recover",
    "password",
    "credential",
    "suspend",
    "unlock",
    "wallet",
    "bonus",
    "free",
)

URL_SHORTENERS = frozenset(
    {
        "bit.ly",
        "tinyurl.com",
        "t.co",
        "goo.gl",
        "ow.ly",
        "is.gd",
        "buff.ly",
        "adf.ly",
        "bit.do",
        "cutt.ly",
        "rebrand.ly",
        "rb.gy",
        "shorturl.at",
        "tiny.cc",
        "v.gd",
        "tr.im",
    }
)

SUSPICIOUS_TLDS = frozenset(
    {
        "tk",
        "ml",
        "ga",
        "cf",
        "gq",
        "xyz",
        "top",
        "club",
        "online",
        "site",
        "website",
        "icu",
        "buzz",
        "work",
        "click",
        "link",
        "info",
        "bid",
        "vip",
        "win",
        "loan",
        "support",
        "ru",
        "cn",
    }
)

_HEX_IP_RE = re.compile(r"^0x[0-9a-f]+$", re.IGNORECASE)


def _strip_scheme(url: str) -> str:
    return re.sub(r"^https?://", "", url, flags=re.IGNORECASE)


def _safe_parse_url(raw_url: str):
    cleaned = raw_url.strip()
    target = cleaned if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", cleaned) else "http://" + cleaned
    try:
        parsed = urlparse(target)
        # Accessing .hostname can also raise ValueError on malformed IPv6 or ports
        _ = parsed.hostname
        return parsed
    except ValueError:
        sanitized = target.replace("[", "").replace("]", "")
        try:
            parsed = urlparse(sanitized)
            _ = parsed.hostname
            return parsed
        except ValueError:
            return urlparse("http://invalid.local")


def _is_ip_host(hostname: str) -> int:
    if not hostname:
        return 0
    candidate = hostname.strip("[]")
    try:
        ipaddress.ip_address(candidate)
        return 1
    except ValueError:
        pass
    if _HEX_IP_RE.match(candidate) or candidate.isdigit():
        return 1
    return 0


def extract_url_features(url: str) -> Dict[str, float]:
    """Extract static lexical and structural features from a single URL."""
    raw = "" if url is None else str(url).strip()
    lower_raw = raw.lower()
    uses_https = 1 if lower_raw.startswith("https://") else 0

    parsed = _safe_parse_url(raw)
    try:
        hostname = (parsed.hostname or "").lower()
    except ValueError:
        hostname = parsed.netloc.split("@")[-1].split(":")[0].lower()
    if hostname.startswith("www."):
        core_host = hostname[4:]
    else:
        core_host = hostname

    host_parts = [part for part in core_host.split(".") if part]
    if _is_ip_host(hostname):
        subdomain_count = 0
        tld = ""
    elif len(host_parts) >= 2:
        subdomain_count = max(len(host_parts) - 2, 0)
        tld = host_parts[-1]
    else:
        subdomain_count = 0
        tld = ""

    no_scheme = _strip_scheme(raw)
    special_char_count = sum(
        1 for ch in no_scheme if not ch.isalnum() and ch not in ".-/"
    )

    digit_count = sum(1 for ch in raw if ch.isdigit())
    digit_ratio = round(digit_count / max(len(raw), 1), 4)

    suspicious_keyword_count = sum(1 for kw in SUSPICIOUS_KEYWORDS if kw in lower_raw)
    query_param_count = len(parse_qs(parsed.query, keep_blank_values=True))

    return {
        "url_length": len(raw),
        "domain_length": len(hostname),
        "dot_count": raw.count("."),
        "subdomain_count": subdomain_count,
        "hyphen_count": raw.count("-"),
        "special_char_count": special_char_count,
        "has_ip_address": _is_ip_host(hostname),
        "uses_https": uses_https,
        "suspicious_keyword_count": suspicious_keyword_count,
        "is_shortener": 1 if core_host in URL_SHORTENERS or hostname in URL_SHORTENERS else 0,
        "has_punycode": 1 if "xn--" in hostname or "xn--" in lower_raw else 0,
        "has_suspicious_tld": 1 if tld in SUSPICIOUS_TLDS else 0,
        "has_at_symbol": 1 if "@" in raw else 0,
        "digit_ratio": digit_ratio,
        "path_length": len(parsed.path or ""),
        "query_param_count": query_param_count,
    }


def extract_url_features_batch(urls: List[str]) -> List[List[float]]:
    """Extract ordered feature vectors for a batch of URLs."""
    vectors: List[List[float]] = []
    for url in urls:
        feat = extract_url_features(url)
        vectors.append([feat[name] for name in URL_FEATURE_NAMES])
    return vectors
