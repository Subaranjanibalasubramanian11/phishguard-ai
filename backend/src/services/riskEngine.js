/**
 * Intelligent Risk Assessment Engine
 * Combines ML phishing probability with static heuristic signals to produce
 * an authoritative 0-100 riskScore, riskLevel, topIndicators, and recommendations.
 * Never claims "confirmed phishing" solely from ML output.
 */

export function getRiskLevel(riskScore) {
  if (riskScore >= 75) return "Critical";
  if (riskScore >= 50) return "High";
  if (riskScore >= 25) return "Medium";
  return "Low";
}

export function sanitizeUrlSummary(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  // Strip any embedded credentials in user:pass@host form so secrets are not persisted
  const masked = trimmed.replace(
    /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/@\s]+:[^/@\s]+)@/,
    "$1[redacted]@"
  );
  return masked.slice(0, 500);
}

export function sanitizeEmailSummary(subject, body) {
  const cleanSubj = String(subject || "").replace(/\s+/g, " ").trim();
  if (cleanSubj) {
    return cleanSubj.slice(0, 200);
  }
  const cleanSnippet = String(body || "").replace(/\s+/g, " ").trim().slice(0, 80);
  return cleanSnippet ? `[No Subject] ${cleanSnippet}...` : "[No Subject Email]";
}

function buildRecommendations({ scanType, riskLevel, indicators }) {
  const recs = [];

  if (riskLevel === "Critical" || riskLevel === "High") {
    if (scanType === "url") {
      recs.push("Do not enter passwords, OTPs, or payment details on this link.");
      recs.push("Close the page and navigate manually to the official domain via a trusted bookmark.");
    } else {
      recs.push("Do not click links, download attachments, or reply with sensitive information.");
      recs.push("Verify the request independently using the organization's official website or phone number.");
    }
    if (indicators.some((item) => item.toLowerCase().includes("reply-to"))) {
      recs.push("Inspect the sender and Reply-To headers closely; mismatched domains are a strong spoofing sign.");
    }
    if (indicators.some((item) => item.toLowerCase().includes("shortener"))) {
      recs.push("Expand shortened URLs in a preview tool before visiting them.");
    }
    recs.push("Report this suspicious item to your IT or security team if received at work or university.");
  } else if (riskLevel === "Medium") {
    recs.push("Proceed with caution and double-check the domain spelling before signing in.");
    recs.push("Avoid submitting sensitive credentials until the source is independently verified.");
    if (scanType === "email") {
      recs.push("Confirm any urgent or billing request through an established, trusted contact channel.");
    }
  } else {
    recs.push("Risk signals appear low based on static analysis, though standard caution still applies.");
    recs.push("Always verify the browser padlock and exact domain name before entering credentials.");
  }

  return recs;
}

export function assessUrlRisk(mlResult, rawUrl = "") {
  const mlProbability = Math.min(Math.max(Number(mlResult?.phishing_probability ?? 0), 0), 1);
  const features = mlResult?.extracted_features || {};
  const shapExplanation = mlResult?.shap_explanation || {};

  let bonus = 0;
  const heuristicIndicators = [];

  if (Number(features.has_ip_address) === 1) {
    bonus += 25;
    heuristicIndicators.push("Uses a raw IP address instead of a registered domain name.");
  }
  if (Number(features.has_at_symbol) === 1) {
    bonus += 20;
    heuristicIndicators.push("Contains an '@' symbol that can obscure the true destination host.");
  }
  if (Number(features.has_punycode) === 1) {
    bonus += 18;
    heuristicIndicators.push("Contains Punycode (xn--) encoding commonly seen in lookalike domains.");
  }
  if (Number(features.is_shortener) === 1) {
    bonus += 12;
    heuristicIndicators.push("Uses a URL shortener service that hides the destination URL.");
  }
  if (Number(features.has_suspicious_tld) === 1) {
    bonus += 10;
    heuristicIndicators.push("Uses a high-risk top-level domain (TLD).");
  }
  const kwCount = Number(features.suspicious_keyword_count || 0);
  if (kwCount >= 2) {
    bonus += 10;
    heuristicIndicators.push(`Contains ${kwCount} phishing-related keywords in the URL.`);
  } else if (kwCount === 1) {
    bonus += 5;
  }

  const lowerUrl = String(rawUrl).toLowerCase();
  if (lowerUrl.startsWith("http://") && Number(features.uses_https) === 0 && mlProbability >= 0.3) {
    bonus += 5;
    heuristicIndicators.push("Uses unencrypted HTTP instead of HTTPS.");
  }

  const baseMlScore = Math.round(mlProbability * 80);
  const riskScore = Math.min(100, Math.max(0, baseMlScore + bonus));
  const riskLevel = getRiskLevel(riskScore);
  const prediction = riskScore >= 50 || mlProbability >= 0.5 ? "Phishing" : "Legitimate";

  const shapFactors = Array.isArray(shapExplanation.increasing_risk)
    ? shapExplanation.increasing_risk.map((f) => f.explanation).filter(Boolean)
    : [];

  const topIndicators = [...new Set([...heuristicIndicators, ...shapFactors])].slice(0, 6);
  if (topIndicators.length === 0 && Array.isArray(shapExplanation.top_factors)) {
    for (const factor of shapExplanation.top_factors.slice(0, 4)) {
      if (factor?.explanation) topIndicators.push(factor.explanation);
    }
  }

  const summary =
    riskLevel === "Critical" || riskLevel === "High"
      ? `Elevated phishing risk (${riskLevel}, score ${riskScore}/100) based on combined ML confidence and URL structure signals.`
      : riskLevel === "Medium"
        ? `Moderate risk signals detected (Medium, score ${riskScore}/100); manual verification is recommended.`
        : `Low phishing risk detected (Low, score ${riskScore}/100) from static URL analysis.`;

  return {
    prediction,
    mlProbability: Number(mlProbability.toFixed(4)),
    riskScore,
    riskLevel,
    topIndicators,
    explanation: {
      summary,
      mlSummary: shapExplanation.summary || "",
      baseValue: shapExplanation.base_value ?? null,
      extractedFeatures: features,
      topFactors: shapExplanation.top_factors || [],
      increasingRisk: shapExplanation.increasing_risk || [],
      decreasingRisk: shapExplanation.decreasing_risk || [],
    },
    recommendations: buildRecommendations({
      scanType: "url",
      riskLevel,
      indicators: topIndicators,
    }),
  };
}

export function assessEmailRisk(mlResult) {
  const mlProbability = Math.min(Math.max(Number(mlResult?.phishing_probability ?? 0), 0), 1);
  const heuristics = mlResult?.heuristics || {};
  const limeExplanation = mlResult?.lime_explanation || {};

  let bonus = 0;
  const heuristicIndicators = Array.isArray(heuristics.heuristic_risk_flags)
    ? [...heuristics.heuristic_risk_flags]
    : [];

  if (Number(heuristics.sender_reply_to_mismatch) === 1) {
    bonus += 20;
  }
  if (Number(heuristics.suspicious_url_count || 0) > 0) {
    bonus += 15;
  }
  const urgencyCount = Number(heuristics.urgency_keyword_count || 0);
  if (urgencyCount >= 2) {
    bonus += 10;
  } else if (urgencyCount === 1) {
    bonus += 5;
  }
  if (Number(heuristics.verification_keyword_count || 0) >= 1) {
    bonus += 8;
  }
  if (Number(heuristics.banking_keyword_count || 0) >= 1) {
    bonus += 7;
  }

  const baseMlScore = Math.round(mlProbability * 80);
  const riskScore = Math.min(100, Math.max(0, baseMlScore + bonus));
  const riskLevel = getRiskLevel(riskScore);
  const prediction = riskScore >= 50 || mlProbability >= 0.5 ? "Phishing" : "Legitimate";

  const limeFactors = Array.isArray(limeExplanation.increasing_risk)
    ? limeExplanation.increasing_risk.map((t) => t.explanation).filter(Boolean)
    : [];

  const topIndicators = [...new Set([...heuristicIndicators, ...limeFactors])].slice(0, 6);
  if (topIndicators.length === 0 && Array.isArray(limeExplanation.top_tokens)) {
    for (const token of limeExplanation.top_tokens.slice(0, 4)) {
      if (token?.explanation) topIndicators.push(token.explanation);
    }
  }

  const summary =
    riskLevel === "Critical" || riskLevel === "High"
      ? `Elevated phishing risk (${riskLevel}, score ${riskScore}/100) detected across email wording and header/link heuristics.`
      : riskLevel === "Medium"
        ? `Moderate risk signals detected (Medium, score ${riskScore}/100); verify sender identity before acting.`
        : `Low phishing risk detected (Low, score ${riskScore}/100) from email text and header checks.`;

  return {
    prediction,
    mlProbability: Number(mlProbability.toFixed(4)),
    riskScore,
    riskLevel,
    topIndicators,
    explanation: {
      summary,
      mlSummary: limeExplanation.summary || "",
      heuristics,
      topTokens: limeExplanation.top_tokens || [],
      increasingRisk: limeExplanation.increasing_risk || [],
      decreasingRisk: limeExplanation.decreasing_risk || [],
    },
    recommendations: buildRecommendations({
      scanType: "email",
      riskLevel,
      indicators: topIndicators,
    }),
  };
}
