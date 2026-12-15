/**
 * PhishGuard AI — Background Service Worker (Manifest V3)
 * Scans active web URLs against Backend API (http://localhost:5000/api/v1/extension/check-url),
 * caches results for 10 minutes, updates extension badges, and alerts content.js on High/Critical risk.
 */

const API_URL = "http://localhost:5000/api/v1/extension/check-url";
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 100;
const CACHE_STORAGE_KEY = "pg_url_cache";
const TOKEN_STORAGE_KEY = "pg_jwt_token";

const inFlightRequests = new Map();

const BADGE_CONFIG = {
  Low: { text: "LOW", color: "#10b981" },
  Medium: { text: "MED", color: "#f59e0b" },
  High: { text: "HIGH", color: "#f97316" },
  Critical: { text: "CRIT", color: "#e11d48" },
};

function isIgnoredUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return true;
  const url = rawUrl.trim();
  if (!url) return true;

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return true;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return true;
  }

  // Never disrupt PhishGuard's own dashboard or local API ports
  const host = parsed.hostname.toLowerCase();
  const port = parsed.port;
  if ((host === "localhost" || host === "127.0.0.1") && (port === "5173" || port === "5000" || port === "5001")) {
    return true;
  }

  return false;
}

async function setTabBadge(tabId, riskLevel, isError = false) {
  if (typeof tabId !== "number" || tabId < 0) return;

  try {
    if (isError) {
      await chrome.action.setBadgeText({ text: "OFF", tabId });
      await chrome.action.setBadgeBackgroundColor({ color: "#64748b", tabId });
      return;
    }

    const cfg = BADGE_CONFIG[riskLevel];
    if (!cfg) {
      await chrome.action.setBadgeText({ text: "", tabId });
      return;
    }

    await chrome.action.setBadgeText({ text: cfg.text, tabId });
    await chrome.action.setBadgeBackgroundColor({ color: cfg.color, tabId });
  } catch {
    // Tab may have closed before badge update completed
  }
}

async function getCachedResult(url) {
  const data = await chrome.storage.local.get(CACHE_STORAGE_KEY);
  const cache = data[CACHE_STORAGE_KEY] || {};
  const entry = cache[url];
  if (!entry) return null;

  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    delete cache[url];
    await chrome.storage.local.set({ [CACHE_STORAGE_KEY]: cache });
    return null;
  }

  return entry.result;
}

async function setCachedResult(url, result) {
  const data = await chrome.storage.local.get(CACHE_STORAGE_KEY);
  const cache = data[CACHE_STORAGE_KEY] || {};
  const now = Date.now();

  // Prune expired entries
  for (const [key, val] of Object.entries(cache)) {
    if (!val || now - val.cachedAt > CACHE_TTL_MS) {
      delete cache[key];
    }
  }

  // Cap cache size cleanly
  const keys = Object.keys(cache);
  if (keys.length >= MAX_CACHE_ENTRIES) {
    keys
      .sort((a, b) => cache[a].cachedAt - cache[b].cachedAt)
      .slice(0, keys.length - MAX_CACHE_ENTRIES + 1)
      .forEach((oldestKey) => delete cache[oldestKey]);
  }

  cache[url] = { result, cachedAt: now };
  await chrome.storage.local.set({ [CACHE_STORAGE_KEY]: cache });
}

async function getSavedToken() {
  const data = await chrome.storage.local.get(TOKEN_STORAGE_KEY);
  const token = data[TOKEN_STORAGE_KEY];
  return typeof token === "string" && token.trim() ? token.trim() : "";
}

async function notifyContentScriptIfRisky(tabId, result) {
  if (!result || (result.riskLevel !== "High" && result.riskLevel !== "Critical")) {
    return;
  }
  if (typeof tabId !== "number" || tabId < 0) return;

  try {
    await chrome.tabs.sendMessage(tabId, {
      type: "PHISHGUARD_SCAN_RESULT",
      result,
    });
  } catch {
    // Content script may not be injected yet or tab is restricted
  }
}

async function callBackendCheckUrl(url) {
  if (inFlightRequests.has(url)) {
    return inFlightRequests.get(url);
  }

  const promise = (async () => {
    const token = await getSavedToken();
    const headers = { "Content-Type": "application/json" };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ url }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `Backend returned HTTP ${response.status}`);
    }

    const recs = Array.isArray(data.recommendedActions)
      ? data.recommendedActions
      : Array.isArray(data.recommendations)
        ? data.recommendations
        : [];
    const conf = data.confidence ?? data.mlProbability ?? 0;

    const normalized = {
      url,
      scanId: data.scanId,
      riskScore: data.riskScore,
      riskLevel: data.riskLevel,
      prediction: data.prediction,
      mlProbability: conf,
      confidence: conf,
      topIndicators: Array.isArray(data.topIndicators) ? data.topIndicators : [],
      recommendations: recs,
      recommendedActions: recs,
      explanation: data.explanation || {},
      scannedAt: new Date().toISOString(),
    };

    await setCachedResult(url, normalized);
    return normalized;
  })();

  inFlightRequests.set(url, promise);
  try {
    return await promise;
  } finally {
    inFlightRequests.delete(url);
  }
}

async function inspectTabUrl(tabId, url, forceRefresh = false) {
  if (isIgnoredUrl(url)) {
    await setTabBadge(tabId, null, false);
    return { ignored: true, url: url || "" };
  }

  if (!forceRefresh) {
    const cached = await getCachedResult(url);
    if (cached) {
      await setTabBadge(tabId, cached.riskLevel, false);
      await notifyContentScriptIfRisky(tabId, cached);
      return { ignored: false, fromCache: true, result: cached };
    }
  }

  try {
    const result = await callBackendCheckUrl(url);
    await setTabBadge(tabId, result.riskLevel, false);
    await notifyContentScriptIfRisky(tabId, result);
    return { ignored: false, fromCache: false, result };
  } catch (err) {
    await setTabBadge(tabId, null, true);
    throw err;
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete" || !tab?.url) return;
  inspectTabUrl(tabId, tab.url, false).catch(() => {
    // Handled gracefully via OFF badge; popup will display clear offline message
  });
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab?.url || isIgnoredUrl(tab.url)) {
      await setTabBadge(tabId, null, false);
      return;
    }
    const cached = await getCachedResult(tab.url);
    if (cached) {
      await setTabBadge(tabId, cached.riskLevel, false);
    }
  } catch {
    // Ignore closed/inaccessible tabs
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "SCAN_TAB_URL") {
    inspectTabUrl(message.tabId, message.url, Boolean(message.forceRefresh))
      .then((payload) => sendResponse({ ok: true, ...payload }))
      .catch((err) =>
        sendResponse({
          ok: false,
          error:
            err?.message ||
            "Cannot reach PhishGuard backend at http://localhost:5000.",
        })
      );
    return true;
  }

  if (message?.type === "CHECK_CACHED_BANNER" && sender.tab?.url) {
    if (isIgnoredUrl(sender.tab.url)) {
      sendResponse({ ok: true, result: null });
      return false;
    }
    getCachedResult(sender.tab.url)
      .then((cached) => sendResponse({ ok: true, result: cached }))
      .catch(() => sendResponse({ ok: true, result: null }));
    return true;
  }

  return false;
});
