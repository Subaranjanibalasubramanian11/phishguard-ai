import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { Scan } from "../src/models/Scan.js";
import { User } from "../src/models/User.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/phishguard_ai_test";

const mockMlClient = {
  async checkMlHealth() {
    return {
      reachable: true,
      status: "ok",
      models_loaded: { url_model: true, email_model: true },
    };
  },
  async predictUrlWithMl(url) {
    const isPhish = url.includes("192.168") || url.includes("verify") || url.includes(".tk");
    return {
      success: true,
      prediction: isPhish ? "Phishing" : "Safe",
      phishing_probability: isPhish ? 0.88 : 0.08,
      risk_score: isPhish ? 88 : 8,
      extracted_features: {
        url_length: url.length,
        has_ip_address: url.includes("192.168") ? 1 : 0,
        has_at_symbol: url.includes("@") ? 1 : 0,
        has_punycode: url.includes("xn--") ? 1 : 0,
        is_shortener: url.includes("bit.ly") ? 1 : 0,
        has_suspicious_tld: url.includes(".tk") ? 1 : 0,
        suspicious_keyword_count: isPhish ? 2 : 0,
        uses_https: url.startsWith("https://") ? 1 : 0,
      },
      shap_explanation: {
        base_value: 0.5,
        summary: isPhish ? "Flagged by URL structure." : "URL structure appears safe.",
        top_factors: [
          {
            feature: "suspicious_keyword_count",
            label: "Suspicious phishing keywords in URL",
            shap_value: isPhish ? 0.21 : -0.14,
            explanation: isPhish
              ? "Suspicious phishing keywords in URL (2) increased phishing risk (+0.210)"
              : "Suspicious phishing keywords in URL (0) reduced phishing risk (-0.140)",
          },
        ],
        increasing_risk: isPhish
          ? [{ explanation: "Suspicious phishing keywords in URL (2) increased phishing risk (+0.210)" }]
          : [],
        decreasing_risk: isPhish
          ? []
          : [{ explanation: "Suspicious phishing keywords in URL (0) reduced phishing risk (-0.140)" }],
      },
    };
  },
  async predictEmailWithMl({ subject = "", body = "", sender = "", reply_to = "" }) {
    const combined = `${subject} ${body}`.toLowerCase();
    const isPhish = combined.includes("urgent") || combined.includes("verify");
    const senderDomain = sender.includes("@") ? sender.split("@")[1] : "";
    const replyDomain = reply_to.includes("@") ? reply_to.split("@")[1] : "";
    const mismatch = senderDomain && replyDomain && senderDomain !== replyDomain ? 1 : 0;

    return {
      success: true,
      prediction: isPhish ? "Phishing Email" : "Safe Email",
      phishing_probability: isPhish ? 0.91 : 0.05,
      risk_score: isPhish ? 91 : 5,
      heuristics: {
        embedded_url_count: isPhish ? 1 : 0,
        suspicious_url_count: isPhish ? 1 : 0,
        urgency_keyword_count: isPhish ? 1 : 0,
        verification_keyword_count: isPhish ? 1 : 0,
        banking_keyword_count: isPhish ? 1 : 0,
        sender_domain: senderDomain,
        reply_to_domain: replyDomain,
        sender_reply_to_mismatch: mismatch,
        heuristic_risk_flags: mismatch
          ? [`Sender domain (${senderDomain}) differs from Reply-To domain (${replyDomain}).`]
          : [],
      },
      lime_explanation: {
        summary: isPhish ? "Suspicious wording detected." : "Normal business wording.",
        top_tokens: [
          {
            token: isPhish ? "urgent" : "meeting",
            weight: isPhish ? 0.19 : -0.15,
            explanation: isPhish
              ? "Word 'urgent' increased phishing likelihood (+0.190)"
              : "Word 'meeting' supported safe classification (-0.150)",
          },
        ],
        increasing_risk: isPhish
          ? [{ explanation: "Word 'urgent' increased phishing likelihood (+0.190)" }]
          : [],
        decreasing_risk: isPhish
          ? []
          : [{ explanation: "Word 'meeting' supported safe classification (-0.150)" }],
      },
    };
  },
};

describe("PhishGuard AI Backend API Integration Tests", () => {
  let app;
  let authToken;
  let createdUrlScanId;

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDB(TEST_MONGO_URI);
    await Promise.all([User.deleteMany({}), Scan.deleteMany({})]);
    app = createApp({ mlClient: mockMlClient });
  });

  after(async () => {
    await Promise.all([User.deleteMany({}), Scan.deleteMany({})]);
    await disconnectDB();
  });

  test("GET /api/v1/health reports database and ML service connectivity", async () => {
    const res = await request(app).get("/api/v1/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.database.connected, true);
    assert.equal(res.body.mlService.reachable, true);
  });

  test("Auth register, duplicate check, login, demo, and /me", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      name: "Student Tester",
      email: "student@example.com",
      password: "Password123!",
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.success, true);
    assert.ok(reg.body.token);
    assert.equal(reg.body.user.email, "student@example.com");

    const dup = await request(app).post("/api/v1/auth/register").send({
      name: "Student Tester",
      email: "student@example.com",
      password: "Password123!",
    });
    assert.equal(dup.status, 409);

    const badLogin = await request(app).post("/api/v1/auth/login").send({
      email: "student@example.com",
      password: "wrong-password",
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request(app).post("/api/v1/auth/login").send({
      email: "student@example.com",
      password: "Password123!",
    });
    assert.equal(goodLogin.status, 200);
    authToken = goodLogin.body.token;

    const meUnauth = await request(app).get("/api/v1/auth/me");
    assert.equal(meUnauth.status, 401);

    const meAuth = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${authToken}`);
    assert.equal(meAuth.status, 200);
    assert.equal(meAuth.body.user.email, "student@example.com");

    const demo = await request(app).post("/api/v1/auth/demo");
    assert.equal(demo.status, 200);
    assert.equal(demo.body.user.role, "demo");
  });

  test("Protected URL and Email scan endpoints validate, score, and persist scans", async () => {
    const unauth = await request(app)
      .post("/api/v1/scans/url")
      .send({ url: "https://example.com" });
    assert.equal(unauth.status, 401);

    const invalidUrl = await request(app)
      .post("/api/v1/scans/url")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ url: "not a valid url with spaces" });
    assert.equal(invalidUrl.status, 400);

    const phishUrlRes = await request(app)
      .post("/api/v1/scans/url")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ url: "http://192.168.1.50/verify-login@evil.tk" });
    assert.equal(phishUrlRes.status, 201);
    assert.equal(phishUrlRes.body.scan.prediction, "Phishing");
    assert.equal(phishUrlRes.body.scan.riskLevel, "Critical");
    createdUrlScanId = phishUrlRes.body.scan._id;

    const safeUrlRes = await request(app)
      .post("/api/v1/scans/url")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ url: "https://www.wikipedia.org/wiki/Phishing" });
    assert.equal(safeUrlRes.status, 201);
    assert.equal(safeUrlRes.body.scan.prediction, "Legitimate");
    assert.equal(safeUrlRes.body.scan.riskLevel, "Low");

    const badEmailRes = await request(app)
      .post("/api/v1/scans/email")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ subject: "  ", body: "" });
    assert.equal(badEmailRes.status, 400);

    const phishEmailRes = await request(app)
      .post("/api/v1/scans/email")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        subject: "Urgent Bank Verification",
        body: "Please verify your bank account immediately.",
        sender: "alerts@bank.com",
        reply_to: "scammer@evil.xyz",
      });
    assert.equal(phishEmailRes.status, 201);
    assert.equal(phishEmailRes.body.scan.prediction, "Phishing");
    assert.equal(phishEmailRes.body.scan.riskLevel, "Critical");
    assert.equal(phishEmailRes.body.scan.senderInfo.replyToDomain, "evil.xyz");
  });

  test("Extension check-url accepts chrome-extension origin, returns aligned fields, and deep-links to dashboard", async () => {
    const extRes = await request(app)
      .post("/api/v1/extension/check-url")
      .set("Origin", "chrome-extension://abcdefghijklmnop")
      .send({ url: "http://192.168.1.99/verify.tk" });
    assert.equal(extRes.status, 200);
    assert.equal(extRes.headers["access-control-allow-origin"], "chrome-extension://abcdefghijklmnop");
    assert.equal(extRes.body.success, true);
    assert.ok(extRes.body.scanId);
    assert.equal(extRes.body.prediction, "Phishing");
    assert.equal(typeof extRes.body.confidence, "number");
    assert.ok(Array.isArray(extRes.body.topIndicators));
    assert.ok(Array.isArray(extRes.body.recommendations));
    assert.ok(Array.isArray(extRes.body.recommendedActions));

    // Verify authenticated dashboard user can deep-link directly to an unauthenticated extension scan report
    const deepLinkRes = await request(app)
      .get(`/api/v1/scans/${extRes.body.scanId}`)
      .set("Authorization", `Bearer ${authToken}`);
    assert.equal(deepLinkRes.status, 200);
    assert.equal(deepLinkRes.body.scan._id, extRes.body.scanId);

    // Also test extension check-url WITH authenticated Bearer JWT
    const extAuthRes = await request(app)
      .post("/api/v1/extension/check-url")
      .set("Origin", "chrome-extension://abcdefghijklmnop")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ url: "https://www.wikipedia.org" });
    assert.equal(extAuthRes.status, 200);
    assert.equal(extAuthRes.body.prediction, "Legitimate");
  });

  test("Scan history, single report, JSON/CSV export, and real MongoDB analytics", async () => {
    const listRes = await request(app)
      .get("/api/v1/scans?scanType=url&prediction=Phishing&page=1&limit=5")
      .set("Authorization", `Bearer ${authToken}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.scans.length, 1);
    assert.equal(listRes.body.pagination.total, 1);

    const singleRes = await request(app)
      .get(`/api/v1/scans/${createdUrlScanId}`)
      .set("Authorization", `Bearer ${authToken}`);
    assert.equal(singleRes.status, 200);
    assert.equal(singleRes.body.scan._id, createdUrlScanId);

    const jsonExport = await request(app)
      .get(`/api/v1/scans/${createdUrlScanId}/export?format=json`)
      .set("Authorization", `Bearer ${authToken}`);
    assert.equal(jsonExport.status, 200);
    assert.ok(jsonExport.headers["content-disposition"].includes(".json"));

    const csvExport = await request(app)
      .get(`/api/v1/scans/${createdUrlScanId}/export?format=csv`)
      .set("Authorization", `Bearer ${authToken}`);
    assert.equal(csvExport.status, 200);
    assert.ok(csvExport.headers["content-disposition"].includes(".csv"));
    assert.ok(csvExport.text.includes('"Scan ID","Channel","Scan Type"'));

    const analyticsRes = await request(app)
      .get("/api/v1/analytics/summary")
      .set("Authorization", `Bearer ${authToken}`);
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.summary.totalScans, 4);
    assert.equal(analyticsRes.body.summary.phishingCount, 2);
    assert.equal(analyticsRes.body.summary.legitimateCount, 2);
    assert.equal(analyticsRes.body.summary.highCriticalAlerts, 2);
    assert.equal(analyticsRes.body.recentScans.length, 4);
    assert.ok(analyticsRes.body.topSuspiciousIndicators.length > 0);
  });
});
