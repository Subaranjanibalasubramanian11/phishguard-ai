/**
 * PhishGuard AI — Live End-to-End Integration Test Runner
 * Spawns Flask ML Service (5001) + Node Backend (5000) against local MongoDB,
 * runs real HTTP requests end-to-end across Auth, URL/SHAP, Email/LIME, Extension,
 * History, Report Deep-Link, JSON/CSV Export, and Analytics, then cleans up cleanly.
 */

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, "..");
const ROOT_DIR = path.resolve(BACKEND_DIR, "..");
const ML_DIR = path.join(ROOT_DIR, "ml-service");

const ML_PORT = process.env.E2E_ML_PORT || "5011";
const BACKEND_PORT = process.env.E2E_BACKEND_PORT || "5010";
const ML_PYTHON = path.join(ML_DIR, ".venv", "Scripts", "python.exe");
const ML_HEALTH_URL = `http://127.0.0.1:${ML_PORT}/health`;
const BACKEND_BASE = `http://127.0.0.1:${BACKEND_PORT}/api/v1`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth(url, label, timeoutMs = 90000) {
  const start = Date.now();
  let lastInfo = "no response yet";
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      const text = await res.text();
      lastInfo = `HTTP ${res.status}: ${text}`;
      if (res.ok) {
        const data = JSON.parse(text);
        if (data.status === "ok") return data;
      }
    } catch (err) {
      lastInfo = err?.cause?.code || err?.message || String(err);
    }
    await sleep(600);
  }
  throw new Error(`${label} did not become healthy within ${timeoutMs}ms (last: ${lastInfo})`);
}

function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      child.kill("SIGTERM");
    }
  } catch {
    // Process may have already exited
  }
}

async function runE2E() {
  const mlLogs = [];
  const backendLogs = [];

  const mlProc = spawn(ML_PYTHON, ["app.py"], {
    cwd: ML_DIR,
    env: {
      ...process.env,
      FLASK_PORT: ML_PORT,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  mlProc.stdout.on("data", (d) => mlLogs.push(d.toString()));
  mlProc.stderr.on("data", (d) => mlLogs.push(d.toString()));

  const backendProc = spawn("node", ["src/server.js"], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      PORT: BACKEND_PORT,
      ML_SERVICE_URL: `http://127.0.0.1:${ML_PORT}`,
      MONGODB_URI: "mongodb://127.0.0.1:27017/phishguard_ai_e2e",
      NODE_ENV: "test",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  backendProc.stdout.on("data", (d) => backendLogs.push(d.toString()));
  backendProc.stderr.on("data", (d) => backendLogs.push(d.toString()));

  try {
    console.log(`1. Waiting for Flask ML (${ML_PORT}) and Node Backend (${BACKEND_PORT})...`);
    const mlHealth = await waitForHealth(ML_HEALTH_URL, "Flask ML Service");
    assert.equal(mlHealth.models_loaded.url_model, true);
    assert.equal(mlHealth.models_loaded.email_model, true);

    const apiHealth = await waitForHealth(`${BACKEND_BASE}/health`, "Backend API");
    assert.equal(apiHealth.database.connected, true);
    assert.equal(apiHealth.mlService.reachable, true);
    console.log("   PASS: Health checks green across Backend, MongoDB, and Flask ML.");

    // 2. Register unique E2E user
    const uniqueEmail = `e2e_${Date.now()}@phishguard.local`;
    const regRes = await fetch(`${BACKEND_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "E2E Verifier",
        email: uniqueEmail,
        password: "E2ePassword123!",
      }),
    });
    const regData = await regRes.json();
    assert.equal(regRes.status, 201);
    assert.ok(regData.token);
    const token = regData.token;
    console.log("   PASS: User registration & JWT issued.");

    // 3. Test calibrated clean URLs (must be Low Risk 0-24)
    for (const safeUrl of [
      "google.com",
      "https://www.wikipedia.org",
      "https://github.com",
    ]) {
      const res = await fetch(`${BACKEND_BASE}/scans/url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: safeUrl }),
      });
      const data = await res.json();
      assert.equal(res.status, 201);
      assert.equal(data.scan.prediction, "Legitimate");
      assert.equal(data.scan.riskLevel, "Low");
      assert.ok(data.scan.riskScore <= 24, `Expected <=24 for ${safeUrl}, got ${data.scan.riskScore}`);
      assert.ok(data.scan.explanation.topFactors.length > 0);
      console.log(`   PASS: Clean URL '${safeUrl}' -> score=${data.scan.riskScore}/100 (${data.scan.riskLevel})`);
    }

    // 4. Test phishing/suspicious URLs (must be High or Critical 50-100)
    let savedScanId = "";
    for (const badUrl of [
      "http://192.168.45.12/bank-verify-login.tk/update",
      "https://example.com/?login=verify&paypal=update&confirm=account",
    ]) {
      const res = await fetch(`${BACKEND_BASE}/scans/url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: badUrl }),
      });
      const data = await res.json();
      assert.equal(res.status, 201);
      assert.equal(data.scan.prediction, "Phishing");
      assert.ok(["High", "Critical"].includes(data.scan.riskLevel));
      assert.ok(data.scan.riskScore >= 50, `Expected >=50 for ${badUrl}, got ${data.scan.riskScore}`);
      assert.ok(data.scan.explanation.increasingRisk.length > 0);
      savedScanId = data.scan._id;
      console.log(`   PASS: Suspicious URL '${badUrl}' -> score=${data.scan.riskScore}/100 (${data.scan.riskLevel})`);
    }

    // 5. Chrome Extension check-url (unauthenticated + CORS chrome-extension origin)
    const extRes = await fetch(`${BACKEND_BASE}/extension/check-url`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "chrome-extension://phishguarde2etestid",
      },
      body: JSON.stringify({ url: "http://192.168.45.12/bank-verify-login.tk/update" }),
    });
    const extData = await extRes.json();
    assert.equal(extRes.status, 200);
    assert.equal(extRes.headers.get("access-control-allow-origin"), "chrome-extension://phishguarde2etestid");
    assert.ok(extData.scanId);
    assert.equal(typeof extData.riskScore, "number");
    assert.ok(["High", "Critical"].includes(extData.riskLevel));
    assert.equal(typeof extData.confidence, "number");
    assert.ok(Array.isArray(extData.topIndicators) && extData.topIndicators.length > 0);
    assert.ok(Array.isArray(extData.recommendedActions) && extData.recommendedActions.length > 0);
    console.log(`   PASS: Extension unauth check-url -> scanId=${extData.scanId}, risk=${extData.riskScore} (${extData.riskLevel})`);

    // Deep-link lookup for extension scanId from dashboard user session
    const deepRes = await fetch(`${BACKEND_BASE}/scans/${extData.scanId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const deepData = await deepRes.json();
    assert.equal(deepRes.status, 200);
    assert.equal(deepData.scan._id, extData.scanId);
    console.log("   PASS: Dashboard deep-link lookup works for extension scanId.");

    // Authenticated extension scan (with Bearer JWT)
    const extAuthRes = await fetch(`${BACKEND_BASE}/extension/check-url`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "chrome-extension://phishguarde2etestid",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ url: "https://github.com" }),
    });
    const extAuthData = await extAuthRes.json();
    assert.equal(extAuthRes.status, 200);
    assert.equal(extAuthData.prediction, "Legitimate");
    assert.equal(extAuthData.riskLevel, "Low");
    console.log("   PASS: Extension authenticated check-url works with Bearer JWT.");

    // 6. Safe & Phishing Email scans (LIME + Sender/Reply-To mismatch)
    const safeEmailRes = await fetch(`${BACKEND_BASE}/scans/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        subject: "Lab Schedule Update",
        body: "Hi students, tomorrow's project review session starts at 10 AM in Lab 3.",
        sender: "coordinator@university.edu",
        reply_to: "coordinator@university.edu",
      }),
    });
    const safeEmailData = await safeEmailRes.json();
    assert.equal(safeEmailRes.status, 201);
    assert.equal(safeEmailData.scan.prediction, "Legitimate");
    assert.equal(safeEmailData.scan.riskLevel, "Low");
    console.log(`   PASS: Safe Email -> score=${safeEmailData.scan.riskScore}/100 (${safeEmailData.scan.riskLevel})`);

    const phishEmailRes = await fetch(`${BACKEND_BASE}/scans/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        subject: "URGENT: Your Bank Account Has Been Suspended",
        body: "Immediate action required! Click https://bit.ly/verify-bank-now to verify your password and confirm billing details within 24 hours.",
        sender: "security@trusted-bank.com",
        reply_to: "scammer@evil-domain.xyz",
      }),
    });
    const phishEmailData = await phishEmailRes.json();
    assert.equal(phishEmailRes.status, 201);
    assert.equal(phishEmailData.scan.prediction, "Phishing");
    assert.ok(["High", "Critical"].includes(phishEmailData.scan.riskLevel));
    assert.equal(phishEmailData.scan.explanation.heuristics.sender_reply_to_mismatch, 1);
    assert.ok(phishEmailData.scan.explanation.topTokens.length > 0);
    console.log(`   PASS: Phishing Email -> score=${phishEmailData.scan.riskScore}/100 (${phishEmailData.scan.riskLevel})`);

    // 7. History, Export JSON/CSV, Analytics Summary
    const historyRes = await fetch(`${BACKEND_BASE}/scans?page=1&limit=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const historyData = await historyRes.json();
    assert.equal(historyRes.status, 200);
    assert.equal(historyData.pagination.total, 8);

    const jsonExportRes = await fetch(`${BACKEND_BASE}/scans/${savedScanId}/export?format=json`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(jsonExportRes.status, 200);

    const csvExportRes = await fetch(`${BACKEND_BASE}/scans/${savedScanId}/export?format=csv`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(csvExportRes.status, 200);
    const csvText = await csvExportRes.text();
    assert.ok(csvText.includes('"Scan ID","Channel","Scan Type"'));

    const analyticsRes = await fetch(`${BACKEND_BASE}/analytics/summary`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const analyticsData = await analyticsRes.json();
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsData.summary.totalScans, 8);
    assert.equal(analyticsData.summary.phishingCount, 3);
    assert.equal(analyticsData.summary.legitimateCount, 5);
    console.log("   PASS: History, JSON/CSV Export, and MongoDB Analytics verified.");

    console.log("\nALL LIVE E2E INTEGRATION CHECKS PASSED!");
  } catch (err) {
    console.error("--- ML Logs ---\n" + mlLogs.join(""));
    console.error("--- Backend Logs ---\n" + backendLogs.join(""));
    throw err;
  } finally {
    killTree(backendProc);
    killTree(mlProc);
  }
}

runE2E()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("E2E FAILED:", err);
    process.exit(1);
  });
