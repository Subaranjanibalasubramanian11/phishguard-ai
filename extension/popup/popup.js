const DASHBOARD_REPORT_BASE = "http://localhost:5173/reports";
const TOKEN_STORAGE_KEY = "pg_jwt_token";

const els = {
  currentUrl: document.getElementById("currentUrl"),
  cachePill: document.getElementById("cachePill"),
  loadingState: document.getElementById("loadingState"),
  messageState: document.getElementById("messageState"),
  messageTitle: document.getElementById("messageTitle"),
  messageBody: document.getElementById("messageBody"),
  resultSection: document.getElementById("resultSection"),
  riskScoreValue: document.getElementById("riskScoreValue"),
  riskBadge: document.getElementById("riskBadge"),
  predictionLabel: document.getElementById("predictionLabel"),
  riskBar: document.getElementById("riskBar"),
  mlConfidence: document.getElementById("mlConfidence"),
  indicatorsList: document.getElementById("indicatorsList"),
  recommendationsList: document.getElementById("recommendationsList"),
  rescanBtn: document.getElementById("rescanBtn"),
  openReportBtn: document.getElementById("openReportBtn"),
  linkStatusBadge: document.getElementById("linkStatusBadge"),
  jwtInput: document.getElementById("jwtInput"),
  saveTokenBtn: document.getElementById("saveTokenBtn"),
  clearTokenBtn: document.getElementById("clearTokenBtn"),
  tokenFeedback: document.getElementById("tokenFeedback"),
};

let activeTab = null;
let latestScanId = "";

const BAR_COLORS = {
  Low: "#10b981",
  Medium: "#f59e0b",
  High: "#f97316",
  Critical: "#f43f5e",
};

function showLoading() {
  els.loadingState.classList.remove("hidden");
  els.messageState.classList.add("hidden");
  els.resultSection.classList.add("hidden");
  els.rescanBtn.disabled = true;
}

function showMessage(title, body) {
  els.loadingState.classList.add("hidden");
  els.resultSection.classList.add("hidden");
  els.messageState.classList.remove("hidden");
  els.messageTitle.textContent = title;
  els.messageBody.textContent = body;
  els.openReportBtn.disabled = true;
  els.rescanBtn.disabled = false;
  els.cachePill.classList.add("hidden");
}

function populateList(listEl, items, emptyText) {
  listEl.replaceChildren();
  if (!Array.isArray(items) || items.length === 0) {
    const li = document.createElement("li");
    li.textContent = emptyText;
    listEl.appendChild(li);
    return;
  }
  for (const item of items.slice(0, 4)) {
    const li = document.createElement("li");
    li.textContent = String(item);
    listEl.appendChild(li);
  }
}

function renderResult(result, fromCache) {
  els.loadingState.classList.add("hidden");
  els.messageState.classList.add("hidden");
  els.resultSection.classList.remove("hidden");
  els.rescanBtn.disabled = false;

  if (fromCache) {
    els.cachePill.classList.remove("hidden");
  } else {
    els.cachePill.classList.add("hidden");
  }

  const score = Math.min(100, Math.max(0, Number(result.riskScore) || 0));
  const level = result.riskLevel || "Low";

  els.riskScoreValue.textContent = String(score);
  els.riskBar.style.width = `${score}%`;
  els.riskBar.style.backgroundColor = BAR_COLORS[level] || "#06b6d4";

  els.riskBadge.textContent = level;
  els.riskBadge.className = `badge badge-${level.toLowerCase()}`;

  els.predictionLabel.textContent =
    result.prediction === "Phishing" ? "High-Risk Phishing Signal" : "Likely Legitimate";

  const mlProb = Number(result.confidence ?? result.mlProbability ?? 0) * 100;
  els.mlConfidence.textContent = `${mlProb.toFixed(1)}%`;

  populateList(
    els.indicatorsList,
    result.topIndicators,
    "No suspicious URL indicators detected."
  );
  populateList(
    els.recommendationsList,
    result.recommendedActions || result.recommendations,
    "Standard browsing caution applies."
  );

  latestScanId = result.scanId || "";
  els.openReportBtn.disabled = !latestScanId;
}

async function scanCurrentTab(forceRefresh = false) {
  if (!activeTab?.url) {
    showMessage("No Active Web URL", "Open a standard http:// or https:// webpage to scan.");
    return;
  }

  showLoading();
  try {
    const response = await chrome.runtime.sendMessage({
      type: "SCAN_TAB_URL",
      tabId: activeTab.id,
      url: activeTab.url,
      forceRefresh,
    });

    if (!response?.ok) {
      showMessage(
        "Backend Service Unavailable",
        response?.error ||
          "Could not connect to PhishGuard Backend at http://localhost:5000. Ensure MongoDB, Flask ML (5001), and Node Backend (5000) are running."
      );
      return;
    }

    if (response.ignored) {
      showMessage(
        "Protected / Internal Page",
        "Browser internal pages and the PhishGuard AI dashboard are excluded so normal navigation is never interrupted."
      );
      els.rescanBtn.disabled = true;
      return;
    }

    renderResult(response.result, Boolean(response.fromCache));
  } catch {
    showMessage(
      "Connection Error",
      "Unable to reach PhishGuard background service or backend (http://localhost:5000)."
    );
  }
}

async function refreshTokenStatus() {
  const data = await chrome.storage.local.get(TOKEN_STORAGE_KEY);
  const saved = data[TOKEN_STORAGE_KEY];
  if (typeof saved === "string" && saved.trim()) {
    els.linkStatusBadge.textContent = "Account Linked";
    els.linkStatusBadge.classList.add("linked");
    els.jwtInput.value = "";
    els.jwtInput.placeholder = "Token saved (paste new token to replace)";
  } else {
    els.linkStatusBadge.textContent = "Demo Fallback";
    els.linkStatusBadge.classList.remove("linked");
    els.jwtInput.placeholder = "Paste JWT token (eyJ...)";
  }
}

els.rescanBtn.addEventListener("click", () => scanCurrentTab(true));

els.openReportBtn.addEventListener("click", () => {
  if (!latestScanId) return;
  chrome.tabs.create({
    url: `${DASHBOARD_REPORT_BASE}/${encodeURIComponent(latestScanId)}`,
  });
});

els.saveTokenBtn.addEventListener("click", async () => {
  const raw = els.jwtInput.value.trim();
  if (!raw) {
    els.tokenFeedback.textContent = "Please paste a valid JWT token first.";
    return;
  }
  await chrome.storage.local.set({ [TOKEN_STORAGE_KEY]: raw });
  els.tokenFeedback.textContent = "Token saved! Extension scans will link to your account.";
  await refreshTokenStatus();
});

els.clearTokenBtn.addEventListener("click", async () => {
  await chrome.storage.local.remove(TOKEN_STORAGE_KEY);
  els.jwtInput.value = "";
  els.tokenFeedback.textContent = "Token cleared. Using Demo/Extension fallback mode.";
  await refreshTokenStatus();
});

document.addEventListener("DOMContentLoaded", async () => {
  await refreshTokenStatus();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab || null;
  els.currentUrl.textContent = activeTab?.url || "Unavailable";
  await scanCurrentTab(false);
});
