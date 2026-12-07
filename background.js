import {
  DEFAULT_SERVER_URL,
  buildMonitorPayload,
  filterRecentImportantDiffs,
  normalizeServerUrl,
  validateLicenseKeyFormat
} from "./lib/core.js";

async function getConfig() {
  const stored = await chrome.storage.local.get({
    serverUrl: DEFAULT_SERVER_URL,
    licenseKey: "",
    planName: "FREE"
  });
  return {
    serverUrl: normalizeServerUrl(stored.serverUrl),
    licenseKey: stored.licenseKey || "",
    planName: stored.planName || "FREE"
  };
}

async function apiRequest(serverUrl, path, options = {}) {
  const base = normalizeServerUrl(serverUrl);
  const url = `${base}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.headers || {})
    }
  });

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    payload = await response.json();
  } else {
    const text = await response.text();
    payload = { message: text.slice(0, 200) };
  }

  if (!response.ok) {
    const detail = payload?.error || payload?.detail || payload?.message || `HTTP ${response.status}`;
    throw new Error(String(detail));
  }
  return payload;
}

async function updateBadgeFromDiffs(diffs) {
  try {
    const highCount = (Array.isArray(diffs) ? diffs : []).filter(
      (d) => String(d?.severity || "").toUpperCase() === "HIGH"
    ).length;

    if (highCount > 0) {
      await chrome.action.setBadgeText({ text: String(Math.min(highCount, 99)) });
      await chrome.action.setBadgeBackgroundColor({ color: "#f43f5e" });
    } else {
      await chrome.action.setBadgeText({ text: "" });
    }
  } catch {
    // Badge updates are non-critical
  }
}

async function fetchDashboardState(overrideServerUrl) {
  const config = await getConfig();
  const serverUrl = overrideServerUrl ? normalizeServerUrl(overrideServerUrl) : config.serverUrl;

  const [monRes, diffRes, statsRes] = await Promise.all([
    apiRequest(serverUrl, "/api/monitors"),
    apiRequest(serverUrl, "/api/diffs"),
    apiRequest(serverUrl, "/api/stats").catch(() => ({ license: null }))
  ]);

  const monitors = Array.isArray(monRes?.monitors) ? monRes.monitors : [];
  const allDiffs = Array.isArray(diffRes?.diffs) ? diffRes.diffs : [];
  const importantDiffs = filterRecentImportantDiffs(allDiffs, 12);
  await updateBadgeFromDiffs(importantDiffs);

  return {
    serverUrl,
    monitors,
    diffs: importantDiffs,
    allDiffsCount: allDiffs.length,
    license: statsRes?.license || null
  };
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(["serverUrl"]);
  if (!existing.serverUrl) {
    await chrome.storage.local.set({ serverUrl: DEFAULT_SERVER_URL });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== "string") return false;

  (async () => {
    try {
      if (message.type === "COMPETEPULSE_GET_STATE") {
        const data = await fetchDashboardState(message.serverUrl);
        sendResponse({ ok: true, data });
        return;
      }

      if (message.type === "COMPETEPULSE_TRACK_URL") {
        const config = await getConfig();
        const serverUrl = message.serverUrl ? normalizeServerUrl(message.serverUrl) : config.serverUrl;
        const body = buildMonitorPayload({
          url: message.url,
          title: message.title,
          tag: message.tag,
          competitorName: message.competitorName,
          intervalName: message.intervalName || "daily"
        });

        const created = await apiRequest(serverUrl, "/api/monitors", {
          method: "POST",
          body: JSON.stringify(body)
        });

        // Trigger initial baseline snapshot if monitor ID was returned
        const monitorId = created?.id || created?.monitor?.id;
        let checkResult = null;
        if (monitorId) {
          checkResult = await apiRequest(serverUrl, `/api/monitors/${monitorId}/check`, {
            method: "POST"
          }).catch(() => null);
        }

        const state = await fetchDashboardState(serverUrl).catch(() => null);
        sendResponse({ ok: true, data: { created, checkResult, state } });
        return;
      }

      if (message.type === "COMPETEPULSE_CHECK_MONITOR") {
        const config = await getConfig();
        const monitorId = Number(message.monitorId);
        if (!Number.isInteger(monitorId) || monitorId <= 0) {
          throw new Error("Invalid monitor ID.");
        }
        const checkResult = await apiRequest(config.serverUrl, `/api/monitors/${monitorId}/check`, {
          method: "POST"
        });
        const state = await fetchDashboardState(config.serverUrl).catch(() => null);
        sendResponse({ ok: true, data: { checkResult, state } });
        return;
      }

      if (message.type === "COMPETEPULSE_ACTIVATE_LICENSE") {
        const rawKey = String(message.licenseKey || "").trim();
        if (!validateLicenseKeyFormat(rawKey)) {
          throw new Error("Invalid license key format. Expected polar_cp_... or Polar key.");
        }
        const config = await getConfig();
        const activated = await apiRequest(config.serverUrl, "/api/license/activate", {
          method: "POST",
          body: JSON.stringify({ license_key: rawKey })
        });
        const planName = activated?.plan_details?.name || activated?.plan || "PRO";
        await chrome.storage.local.set({ licenseKey: rawKey, planName });
        sendResponse({ ok: true, data: activated });
        return;
      }

      if (message.type === "COMPETEPULSE_HEALTH") {
        const serverUrl = normalizeServerUrl(message.serverUrl);
        const health = await apiRequest(serverUrl, "/api/health");
        sendResponse({ ok: true, data: health });
        return;
      }

      sendResponse({ ok: false, error: "Unknown message type." });
    } catch (err) {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  })();

  return true;
});
