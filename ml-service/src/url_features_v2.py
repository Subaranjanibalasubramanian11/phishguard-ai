"""Static zero-network v2 URL feature extraction (scheme-blind + context-aware keywords + optional trusted-domain guard)."""

from __future__ import annotations

import difflib
import math
import re
from collections import Counter
from typing import Any, Dict, List, Tuple
from urllib.parse import parse_qs, unquote, urlparse

import numpy as np
import tldextract
from scipy.sparse import csr_matrix, hstack

from src.url_features import (
    SUSPICIOUS_KEYWORDS,
    SUSPICIOUS_TLDS,
    URL_SHORTENERS,
    _is_ip_host,
    _safe_parse_url,
    _strip_scheme,
)

try:
    from rapidfuzz import fuzz as _rapidfuzz_fuzz

    HAS_RAPIDFUZZ = True
except ImportError:  # pragma: no cover - difflib fallback
    _rapidfuzz_fuzz = None
    HAS_RAPIDFUZZ = False

# Strictly offline PSL extractor (zero network requests)
_TLD_EXTRACTOR = tldextract.TLDExtract(suffix_list_urls=(), cache_dir=None)

_TOKEN_SPLIT_RE = re.compile(r"[^a-zA-Z0-9]+")
_DIGIT_RUN_RE = re.compile(r"\d+")

TARGET_BRANDS = (
    "paypal",
    "google",
    "apple",
    "microsoft",
    "amazon",
    "facebook",
    "instagram",
    "netflix",
    "linkedin",
    "dropbox",
    "adobe",
    "chase",
    "wellsfargo",
    "citibank",
    "bankofamerica",
    "hdfcbank",
    "icicibank",
    "sbi",
    "axisbank",
    "github",
    "yahoo",
    "outlook",
)

# Exact 32 scheme-blind + context-aware features used by v2.3-B
V2_FEATURE_NAMES: List[str] = [
    "url_length",
    "domain_length",
    "dot_count",
    "subdomain_count",
    "hyphen_count",
    "special_char_count",
    "has_ip_address",
    "is_shortener",
    "has_punycode",
    "has_suspicious_tld",
    "has_at_symbol",
    "digit_ratio",
    "path_length",
    "query_param_count",
    "url_shannon_entropy",
    "host_shannon_entropy",
    "path_shannon_entropy",
    "special_char_ratio",
    "letter_ratio",
    "path_depth",
    "query_length",
    "longest_digit_run",
    "max_token_length",
    "brand_in_subdomain",
    "brand_typosquat_score",
    "has_non_standard_port",
    "uppercase_ratio",
    "tld_length",
    "kw_with_risk_context",
    "kw_count_with_risk",
    "kw_host_with_risk",
    "kw_without_risk_context",
]

V2_FEATURE_LABELS: Dict[str, str] = {
    "url_length": "Total URL length (scheme-normalized)",
    "domain_length": "Domain name length",
    "dot_count": "Number of dots in URL",
    "subdomain_count": "Number of subdomains",
    "hyphen_count": "Number of hyphens (-)",
    "special_char_count": "Special symbol count",
    "has_ip_address": "Raw IP address used instead of domain",
    "is_shortener": "URL shortener service detected",
    "has_punycode": "Punycode (xn--) domain encoding",
    "has_suspicious_tld": "High-risk top-level domain (TLD)",
    "has_at_symbol": "'@' symbol present in URL",
    "digit_ratio": "Proportion of numeric digits in URL",
    "path_length": "URL path length",
    "query_param_count": "Number of query parameters",
    "url_shannon_entropy": "Overall URL character randomness (entropy)",
    "host_shannon_entropy": "Domain character randomness (entropy)",
    "path_shannon_entropy": "URL path character randomness (entropy)",
    "special_char_ratio": "Proportion of special symbols in URL",
    "letter_ratio": "Proportion of alphabetic characters in URL",
    "path_depth": "Number of URL path segments",
    "query_length": "Query string length",
    "longest_digit_run": "Longest consecutive digit sequence",
    "max_token_length": "Longest alphanumeric token in URL",
    "brand_in_subdomain": "Targeted brand name outside registered domain",
    "brand_typosquat_score": "Lookalike brand typosquatting similarity",
    "has_non_standard_port": "Non-standard network port in URL",
    "uppercase_ratio": "Proportion of uppercase characters",
    "tld_length": "Top-level domain suffix length",
    "kw_with_risk_context": "Auth/banking keyword alongside structural risk signals",
    "kw_count_with_risk": "Keyword count paired with structural risk signals",
    "kw_host_with_risk": "Auth/banking keyword in risky domain host",
    "kw_without_risk_context": "Auth/banking keyword without structural spoofing signals",
}

V2_BINARY_FEATURES = frozenset(
    {
        "has_ip_address",
        "is_shortener",
        "has_punycode",
        "has_suspicious_tld",
        "has_at_symbol",
        "brand_in_subdomain",
        "has_non_standard_port",
        "kw_with_risk_context",
        "kw_without_risk_context",
    }
)

V2_PERCENT_FEATURES = frozenset(
    {"digit_ratio", "special_char_ratio", "letter_ratio", "uppercase_ratio", "brand_typosquat_score"}
)

# Shared-hosting / multi-tenant UGC domains excluded from trusted-domain guard
SHARED_UGC_APEX_DOMAINS = frozenset(
    {
        "github.io",
        "netlify.app",
        "vercel.app",
        "web.app",
        "blogspot.com",
        "forms.gle",
        "amazonaws.com",
        "azurewebsites.net",
        "cloudfront.net",
        "pages.dev",
    }
)

SHARED_UGC_SUBDOMAIN_HOSTS = frozenset(
    {
        "sites.google.com",
        "docs.google.com",
        "drive.google.com",
    }
)

TRUSTED_APEX_DOMAINS = frozenset(
    {
        "github.com",
        "gitlab.com",
        "google.com",
        "microsoftonline.com",
        "microsoft.com",
        "linkedin.com",
        "paypal.com",
        "netflix.com",
        "amazon.com",
        "amazon.in",
        "flipkart.com",
        "reddit.com",
        "instagram.com",
        "dropbox.com",
        "wikipedia.org",
        "stackoverflow.com",
        "python.org",
        "apple.com",
        "youtube.com",
        "cloudflare.com",
        "ebay.com",
        "nytimes.com",
        "hdfcbank.com",
        "icicibank.com",
        "onlinesbi.sbi",
        "sbi.co.in",
    }
)

OPEN_REDIRECT_PARAMS = frozenset(
    {
        "redirect",
        "redirect_uri",
        "redirect_url",
        "next",
        "url",
        "continue",
        "return",
        "return_to",
        "returnto",
        "goto",
        "dest",
        "destination",
        "target",
        "rurl",
        "callback",
    }
)


def _shannon_entropy(text: str) -> float:
    if not text:
        return 0.0
    length = len(text)
    counts = Counter(text)
    ent = 0.0
    for count in counts.values():
        p = count / length
        ent -= p * math.log2(p)
    return float(ent)


def _extract_host(url: str) -> str:
    parsed = _safe_parse_url(url)
    try:
        return (parsed.hostname or "").lower()
    except ValueError:
        return parsed.netloc.split("@")[-1].split(":")[0].lower()


def extract_registered_domain(url: str) -> str:
    """Extract offline registered domain via tldextract (zero network requests)."""
    host = _extract_host(url)
    if not host:
        return f"__empty_{hash(url)}"
    if _is_ip_host(host):
        return host
    ext = _TLD_EXTRACTOR(host)
    if ext.domain and ext.suffix:
        return f"{ext.domain}.{ext.suffix}".lower()
    if ext.domain:
        return ext.domain.lower()
    parts = [p for p in host.split(".") if p]
    return ".".join(parts[-2:]) if len(parts) >= 2 else host


def _split_domain_parts(hostname: str) -> Tuple[str, str, str]:
    if not hostname or _is_ip_host(hostname):
        return "", "", ""
    ext = _TLD_EXTRACTOR(hostname)
    return ext.subdomain.lower(), ext.domain.lower(), ext.suffix.lower()


def _brand_similarity(a: str, b: str) -> float:
    if HAS_RAPIDFUZZ and _rapidfuzz_fuzz is not None:
        return float(_rapidfuzz_fuzz.ratio(a, b)) / 100.0
    return float(difflib.SequenceMatcher(None, a, b).ratio())


def _compute_brand_signals(subdomain: str, sld: str, path_query: str) -> Tuple[int, float]:
    sub_lower = subdomain.lower()
    pq_lower = path_query.lower()

    brand_in_sub = 0
    if sld not in TARGET_BRANDS:
        if any(brand in sub_lower for brand in TARGET_BRANDS):
            brand_in_sub = 1
        elif any(f"/{brand}" in pq_lower or f"={brand}" in pq_lower for brand in TARGET_BRANDS):
            brand_in_sub = 1

    if not sld or sld in TARGET_BRANDS:
        return brand_in_sub, 0.0

    candidates = [sld] + [tok for tok in sld.split("-") if len(tok) >= 3]
    best_sim = 0.0
    for cand in candidates:
        for brand in TARGET_BRANDS:
            if abs(len(cand) - len(brand)) > 4:
                continue
            sim = _brand_similarity(cand, brand)
            if sim > best_sim:
                best_sim = sim
    return brand_in_sub, float(best_sim if best_sim >= 0.72 else 0.0)


def extract_v2_features_dict(url: str) -> Dict[str, float]:
    """Extract all 32 scheme-blind + context-aware lexical features for v2.3-B."""
    raw_orig = "" if url is None else str(url).strip()
    no_scheme = _strip_scheme(raw_orig)
    lower_ns = no_scheme.lower()

    parsed = _safe_parse_url(raw_orig)
    try:
        hostname = (parsed.hostname or "").lower()
    except ValueError:
        hostname = parsed.netloc.split("@")[-1].split(":")[0].lower()

    core_host = hostname[4:] if hostname.startswith("www.") else hostname
    host_parts = [part for part in core_host.split(".") if part]
    is_ip = float(_is_ip_host(hostname))

    if is_ip:
        subdomain_count = 0.0
        tld = ""
    elif len(host_parts) >= 2:
        subdomain_count = float(max(len(host_parts) - 2, 0))
        tld = host_parts[-1]
    else:
        subdomain_count = 0.0
        tld = ""

    dot_count = float(no_scheme.count("."))
    hyphen_count = float(no_scheme.count("-"))
    special_char_count = float(
        sum(1 for ch in no_scheme if not ch.isalnum() and ch not in ".-/")
    )

    ns_len = max(len(no_scheme), 1)
    digit_count = sum(1 for ch in no_scheme if ch.isdigit())
    alpha_count = sum(1 for ch in no_scheme if ch.isalpha())
    upper_count = sum(1 for ch in no_scheme if ch.isupper())

    digit_ratio = float(round(digit_count / ns_len, 4))
    special_char_ratio = float(special_char_count / ns_len)
    letter_ratio = float(alpha_count / ns_len)
    uppercase_ratio = float(upper_count / ns_len)

    query_str = parsed.query or ""
    path_str = parsed.path or ""
    query_param_count = float(len(parse_qs(query_str, keep_blank_values=True))) if query_str else 0.0

    url_entropy = _shannon_entropy(lower_ns)
    host_entropy = _shannon_entropy(hostname)
    path_entropy = _shannon_entropy(path_str.lower())

    path_segments = [seg for seg in path_str.split("/") if seg]
    path_depth = float(len(path_segments))
    query_length = float(len(query_str))

    digit_runs = _DIGIT_RUN_RE.findall(no_scheme)
    longest_digit_run = float(max((len(r) for r in digit_runs), default=0))

    tokens = [t for t in _TOKEN_SPLIT_RE.split(no_scheme) if t]
    max_token_length = float(max((len(t) for t in tokens), default=0))

    path_query_lower = f"{path_str}?{query_str}".lower()
    suspicious_keyword_count = float(sum(1 for kw in SUSPICIOUS_KEYWORDS if kw in lower_ns))
    kw_in_host = float(sum(1 for kw in SUSPICIOUS_KEYWORDS if kw in hostname))

    subdomain_str, sld_str, suffix_str = _split_domain_parts(hostname)
    brand_in_sub, brand_typosquat = _compute_brand_signals(
        subdomain_str, sld_str, path_query_lower
    )

    try:
        port_val = parsed.port
        has_non_std_port = 1.0 if (port_val is not None and port_val not in (80, 443)) else 0.0
    except ValueError:
        has_non_std_port = 1.0

    tld_length = float(len(suffix_str) if suffix_str else len(tld))
    is_shortener = 1.0 if (core_host in URL_SHORTENERS or hostname in URL_SHORTENERS) else 0.0
    has_punycode = 1.0 if ("xn--" in hostname or "xn--" in lower_ns) else 0.0
    has_suspicious_tld = 1.0 if tld in SUSPICIOUS_TLDS else 0.0
    has_at_symbol = 1.0 if "@" in no_scheme else 0.0

    has_struct_risk = (
        is_ip == 1.0
        or has_suspicious_tld == 1.0
        or has_punycode == 1.0
        or has_at_symbol == 1.0
        or is_shortener == 1.0
        or brand_typosquat > 0.0
        or float(brand_in_sub) == 1.0
        or subdomain_count >= 2.0
        or hyphen_count >= 3.0
        or has_non_std_port == 1.0
    )
    risk_flag = 1.0 if has_struct_risk else 0.0

    kw_with_risk = 1.0 if (suspicious_keyword_count > 0.0 and has_struct_risk) else 0.0
    kw_count_with_risk = float(suspicious_keyword_count * risk_flag)
    kw_host_with_risk = float(kw_in_host * risk_flag)
    kw_without_risk = 1.0 if (suspicious_keyword_count > 0.0 and not has_struct_risk) else 0.0

    return {
        "url_length": float(len(no_scheme)),
        "domain_length": float(len(hostname)),
        "dot_count": dot_count,
        "subdomain_count": subdomain_count,
        "hyphen_count": hyphen_count,
        "special_char_count": special_char_count,
        "has_ip_address": is_ip,
        "is_shortener": is_shortener,
        "has_punycode": has_punycode,
        "has_suspicious_tld": has_suspicious_tld,
        "has_at_symbol": has_at_symbol,
        "digit_ratio": digit_ratio,
        "path_length": float(len(path_str)),
        "query_param_count": query_param_count,
        "url_shannon_entropy": url_entropy,
        "host_shannon_entropy": host_entropy,
        "path_shannon_entropy": path_entropy,
        "special_char_ratio": special_char_ratio,
        "letter_ratio": letter_ratio,
        "path_depth": path_depth,
        "query_length": query_length,
        "longest_digit_run": longest_digit_run,
        "max_token_length": max_token_length,
        "brand_in_subdomain": float(brand_in_sub),
        "brand_typosquat_score": brand_typosquat,
        "has_non_standard_port": has_non_std_port,
        "uppercase_ratio": uppercase_ratio,
        "tld_length": tld_length,
        "kw_with_risk_context": kw_with_risk,
        "kw_count_with_risk": kw_count_with_risk,
        "kw_host_with_risk": kw_host_with_risk,
        "kw_without_risk_context": kw_without_risk,
    }


def extract_v2_numeric_matrix(urls: List[str]) -> np.ndarray:
    rows = []
    for url in urls:
        d = extract_v2_features_dict(url)
        rows.append([d[name] for name in V2_FEATURE_NAMES])
    return np.asarray(rows, dtype=np.float32)


def build_v2_feature_matrix(
    urls: List[str],
    vectorizer: Any,
    numeric_names: List[str] | None = None,
) -> csr_matrix:
    names = numeric_names or V2_FEATURE_NAMES
    rows = []
    for url in urls:
        d = extract_v2_features_dict(url)
        rows.append([d[name] for name in names])
    X_num = np.asarray(rows, dtype=np.float32)
    X_tfidf = vectorizer.transform([_strip_scheme(u).lower() for u in urls])
    return hstack([csr_matrix(X_num, dtype=np.float32), X_tfidf], format="csr", dtype=np.float32)


def format_v2_feature_label(feature_name: str) -> str:
    if feature_name.startswith("ngram:"):
        token = feature_name[len("ngram:") :]
        return f'URL pattern: "{token}"'
    return V2_FEATURE_LABELS.get(feature_name, feature_name)


def evaluate_trusted_domain_guard(raw_url: str) -> Dict[str, Any]:
    """
    Optional runtime hybrid guard (OFF by default; never used in offline ML benchmarks).
    Strictly verifies:
    - HTTPS scheme
    - No raw '@' or encoded '%40' in URL/authority
    - Valid host without IP literal or punycode 'xn--'
    - Default port only (empty or 443)
    - Offline tldextract registered domain exact match against TRUSTED_APEX_DOMAINS
    - Exclusion of shared-hosting / multi-tenant UGC domains/hosts
    - No open-redirect query parameters or URL-valued query arguments
    """
    raw = "" if raw_url is None else str(raw_url).strip()
    lower_raw = raw.lower()

    if not lower_raw.startswith("https://"):
        return {"eligible": False, "apex_domain": "", "reason": "HTTPS scheme required."}

    if "@" in raw or "%40" in lower_raw:
        return {"eligible": False, "apex_domain": "", "reason": "Credentials/'@' obfuscation detected."}

    try:
        parsed = urlparse(raw)
        port = parsed.port
    except ValueError:
        return {"eligible": False, "apex_domain": "", "reason": "Malformed URL or port."}

    if parsed.username or parsed.password or "@" in parsed.netloc or "%40" in parsed.netloc.lower():
        return {"eligible": False, "apex_domain": "", "reason": "Authority userinfo detected."}

    if port is not None and port != 443:
        return {"eligible": False, "apex_domain": "", "reason": f"Non-default port :{port} rejected."}

    hostname = (parsed.hostname or "").lower().strip(".")
    if not hostname or _is_ip_host(hostname) or "xn--" in hostname or "xn--" in lower_raw:
        return {"eligible": False, "apex_domain": "", "reason": "IP host or punycode rejected."}

    ext = _TLD_EXTRACTOR(hostname)
    if not ext.domain or not ext.suffix:
        return {"eligible": False, "apex_domain": "", "reason": "Unresolved registered domain."}

    apex_domain = f"{ext.domain}.{ext.suffix}".lower()

    if apex_domain in SHARED_UGC_APEX_DOMAINS:
        return {"eligible": False, "apex_domain": apex_domain, "reason": "Shared UGC domain excluded."}

    if any(
        hostname == ugc_host or hostname.endswith(f".{ugc_host}")
        for ugc_host in SHARED_UGC_SUBDOMAIN_HOSTS
    ):
        return {"eligible": False, "apex_domain": apex_domain, "reason": "Shared UGC host excluded."}

    if apex_domain not in TRUSTED_APEX_DOMAINS:
        return {"eligible": False, "apex_domain": apex_domain, "reason": "Domain not in trusted apex set."}

    if parsed.query:
        qs = parse_qs(parsed.query, keep_blank_values=True)
        for key, values in qs.items():
            if key.lower() in OPEN_REDIRECT_PARAMS:
                return {
                    "eligible": False,
                    "apex_domain": apex_domain,
                    "reason": f"Open-redirect query parameter '{key}' rejected.",
                }
            for val in values:
                decoded_val = unquote(val).strip().lower()
                if (
                    decoded_val.startswith("http://")
                    or decoded_val.startswith("https://")
                    or decoded_val.startswith("//")
                ):
                    return {
                        "eligible": False,
                        "apex_domain": apex_domain,
                        "reason": f"Redirect URL in query parameter '{key}' rejected.",
                    }

    return {
        "eligible": True,
        "apex_domain": apex_domain,
        "hostname": hostname,
        "reason": f"Exact trusted apex domain '{apex_domain}' verified over HTTPS.",
    }
