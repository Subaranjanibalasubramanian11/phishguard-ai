/**
 * PhishGuard AI — Privacy-Safe Content Script
 * NEVER reads or transmits page DOM, forms, inputs, or passwords.
 * Only renders a non-intrusive top warning banner when background.js reports High or Critical risk.
 */

(() => {
  const BANNER_HOST_ID = "phishguard-ai-warning-host";
  const DASHBOARD_REPORT_BASE = "http://localhost:5173/reports";

  let dismissedForUrl = "";

  function removeBanner() {
    const existing = document.getElementById(BANNER_HOST_ID);
    if (existing) {
      existing.remove();
    }
  }

  function renderWarningBanner(result) {
    if (!result || (result.riskLevel !== "High" && result.riskLevel !== "Critical")) {
      return;
    }

    const currentUrl = window.location.href;
    if (dismissedForUrl === currentUrl) {
      return;
    }

    removeBanner();

    const host = document.createElement("div");
    host.id = BANNER_HOST_ID;
    host.style.all = "initial";
    host.style.position = "fixed";
    host.style.top = "0";
    host.style.left = "0";
    host.style.right = "0";
    host.style.zIndex = "2147483647";

    const shadow = host.attachShadow({ mode: "closed" });

    const isCritical = result.riskLevel === "Critical";
    const accent = isCritical ? "#f43f5e" : "#f97316";
    const badgeBg = isCritical ? "rgba(244, 63, 94, 0.18)" : "rgba(249, 115, 22, 0.18)";

    const style = document.createElement("style");
    style.textContent = `
      .pg-bar {
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: #060d1f;
        color: #f1f5f9;
        border-bottom: 2px solid ${accent};
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.45);
        padding: 10px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        font-size: 13px;
        line-height: 1.4;
      }
      .pg-left {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 1 1 320px;
        min-width: 0;
      }
      .pg-pill {
        background: ${badgeBg};
        color: ${accent};
        border: 1px solid ${accent};
        border-radius: 9999px;
        padding: 2px 10px;
        font-weight: 700;
        font-size: 11px;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .pg-title {
        font-weight: 700;
        color: #ffffff;
        white-space: nowrap;
      }
      .pg-reason {
        color: #cbd5e1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pg-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .pg-btn {
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        padding: 6px 12px;
        border-radius: 8px;
        cursor: pointer;
        border: 1px solid transparent;
        text-decoration: none;
      }
      .pg-btn-primary {
        background: linear-gradient(90deg, #06b6d4, #2563eb);
        color: #ffffff;
      }
      .pg-btn-dismiss {
        background: #0f172a;
        color: #cbd5e1;
        border-color: #334155;
      }
    `;

    const bar = document.createElement("div");
    bar.className = "pg-bar";

    const left = document.createElement("div");
    left.className = "pg-left";

    const pill = document.createElement("span");
    pill.className = "pg-pill";
    pill.textContent = `${result.riskLevel} Risk · ${result.riskScore}/100`;

    const title = document.createElement("span");
    title.className = "pg-title";
    title.textContent = "PhishGuard AI Alert:";

    const reason = document.createElement("span");
    reason.className = "pg-reason";
    const topReason =
      Array.isArray(result.topIndicators) && result.topIndicators.length > 0
        ? result.topIndicators[0]
        : "Suspicious URL characteristics detected. Avoid entering sensitive credentials.";
    reason.textContent = topReason;
    reason.title = topReason;

    left.append(pill, title, reason);

    const actions = document.createElement("div");
    actions.className = "pg-actions";

    if (result.scanId) {
      const reportBtn = document.createElement("a");
      reportBtn.className = "pg-btn pg-btn-primary";
      reportBtn.href = `${DASHBOARD_REPORT_BASE}/${encodeURIComponent(result.scanId)}`;
      reportBtn.target = "_blank";
      reportBtn.rel = "noopener noreferrer";
      reportBtn.textContent = "View Full Report";
      actions.appendChild(reportBtn);
    }

    const dismissBtn = document.createElement("button");
    dismissBtn.type = "button";
    dismissBtn.className = "pg-btn pg-btn-dismiss";
    dismissBtn.textContent = "Dismiss";
    dismissBtn.addEventListener("click", () => {
      dismissedForUrl = currentUrl;
      removeBanner();
    });

    actions.appendChild(dismissBtn);
    bar.append(left, actions);
    shadow.append(style, bar);

    (document.body || document.documentElement).prepend(host);
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "PHISHGUARD_SCAN_RESULT") {
      renderWarningBanner(message.result);
    }
  });

  // Check if background.js already cached a High/Critical alert for this URL
  try {
    chrome.runtime.sendMessage({ type: "CHECK_CACHED_BANNER" }, (response) => {
      if (chrome.runtime.lastError) return;
      if (response?.ok && response.result) {
        renderWarningBanner(response.result);
      }
    });
  } catch {
    // Ignore extension context invalidation
  }
})();
