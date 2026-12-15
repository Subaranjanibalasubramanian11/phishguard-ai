import assert from "node:assert/strict";
import test from "node:test";
import {
  assessEmailRisk,
  assessUrlRisk,
  getRiskLevel,
  sanitizeEmailSummary,
  sanitizeUrlSummary,
} from "../src/services/riskEngine.js";

test("getRiskLevel maps thresholds accurately", () => {
  assert.equal(getRiskLevel(0), "Low");
  assert.equal(getRiskLevel(24), "Low");
  assert.equal(getRiskLevel(25), "Medium");
  assert.equal(getRiskLevel(49), "Medium");
  assert.equal(getRiskLevel(50), "High");
  assert.equal(getRiskLevel(74), "High");
  assert.equal(getRiskLevel(75), "Critical");
  assert.equal(getRiskLevel(100), "Critical");
});

test("assessUrlRisk separates mlProbability from riskScore and applies heuristics", () => {
  const safeAssessment = assessUrlRisk(
    {
      phishing_probability: 0.06,
      extracted_features: {
        has_ip_address: 0,
        has_at_symbol: 0,
        has_punycode: 0,
        is_shortener: 0,
        has_suspicious_tld: 0,
        suspicious_keyword_count: 0,
        uses_https: 1,
      },
      shap_explanation: {
        summary: "Classified as likely safe.",
        top_factors: [{ explanation: "HTTPS protocol indicator (Yes) reduced phishing risk" }],
        increasing_risk: [],
        decreasing_risk: [],
      },
    },
    "https://www.wikipedia.org"
  );

  assert.equal(safeAssessment.prediction, "Legitimate");
  assert.equal(safeAssessment.riskLevel, "Low");
  assert.equal(safeAssessment.mlProbability, 0.06);
  assert.equal(safeAssessment.riskScore, 5);
  assert.ok(safeAssessment.recommendations.length > 0);

  const phishAssessment = assessUrlRisk(
    {
      phishing_probability: 0.85,
      extracted_features: {
        has_ip_address: 1,
        has_at_symbol: 1,
        has_punycode: 1,
        is_shortener: 0,
        has_suspicious_tld: 1,
        suspicious_keyword_count: 2,
        uses_https: 0,
      },
      shap_explanation: {
        summary: "Flagged as likely phishing.",
        increasing_risk: [{ explanation: "Raw IP address used instead of domain (Yes)" }],
      },
    },
    "http://192.168.1.50/login@xn--pypal-4ve.tk/verify"
  );

  assert.equal(phishAssessment.prediction, "Phishing");
  assert.equal(phishAssessment.riskLevel, "Critical");
  assert.equal(phishAssessment.riskScore, 100);
  assert.equal(phishAssessment.mlProbability, 0.85);
  assert.ok(phishAssessment.topIndicators.length >= 4);
  assert.ok(
    !phishAssessment.explanation.summary.toLowerCase().includes("confirmed phishing")
  );
});

test("assessEmailRisk combines ML probability with header and keyword heuristics", () => {
  const result = assessEmailRisk({
    phishing_probability: 0.72,
    heuristics: {
      sender_reply_to_mismatch: 1,
      suspicious_url_count: 1,
      urgency_keyword_count: 2,
      verification_keyword_count: 1,
      banking_keyword_count: 1,
      heuristic_risk_flags: [
        "Sender domain (bank.com) differs from Reply-To domain (evil.xyz).",
      ],
    },
    lime_explanation: {
      summary: "Flagged as likely phishing email.",
      increasing_risk: [{ explanation: "Word 'urgent' increased phishing likelihood (+0.120)" }],
    },
  });

  assert.equal(result.prediction, "Phishing");
  assert.equal(result.riskLevel, "Critical");
  assert.equal(result.mlProbability, 0.72);
  assert.equal(result.riskScore, 100);
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes("reply-to")));
});

test("sanitizers mask embedded credentials and keep summaries safe", () => {
  const masked = sanitizeUrlSummary("https://alice:supersecret@example.com/login");
  assert.ok(!masked.includes("supersecret"));
  assert.ok(masked.includes("[redacted]@example.com"));

  assert.equal(sanitizeEmailSummary("  Account   Notice  ", "Body text"), "Account Notice");
  assert.ok(sanitizeEmailSummary("", "Hello team").startsWith("[No Subject]"));
});
