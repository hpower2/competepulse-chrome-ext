import {
  DEFAULT_SERVER_URL,
  POLAR_CHECKOUT_LINKS,
  deriveCompetitorName,
  formatRelativeTime,
  formatShortHost,
  isTrackableUrl,
  normalizeServerUrl,
  validateLicenseKeyFormat
} from "./lib/core.js";

const state = {
  serverUrl: DEFAULT_SERVER_URL,
  activeTab: null,
  scan: null,
  monitors: [],
  diffs: [],
  license: null
};

const $ = (id) => document.getElementById(id);

let toastTimer = null;
function showToast(message, isError = false) {
  const el = $("toast");
  if (!el) return;
  el.textContent = String(message || "");
  el.classList.remove("hidden", "error");
  if (isError) el.classList.add("error");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 4000);
}

function clearElement(el) {
  while (el && el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function sendBg(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!response || !response.ok) {
        reject(new Error(response?.error || "Request failed"));
        return;
      }
      resolve(response.data);
    });
  });
}

function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });

  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `panel-${tabName}`);
  });
}

function renderChips(container, items, chipClass, emptyText) {
  clearElement(container);
  if (!Array.isArray(items) || items.length === 0) {
    const empty = document.createElement("span");
    empty.className = "chip-empty";
    empty.textContent = emptyText;
    container.appendChild(empty);
    return;
  }

  for (const label of items) {
    const chip = document.createElement("span");
    chip.className = `chip ${chipClass}`;
    chip.textContent = String(label);
    container.appendChild(chip);
  }
}

function renderScanResult(scan) {
  state.scan = scan;
  $("page-title").textContent = scan.title || "Untitled Page";
  $("page-url").textContent = formatShortHost(scan.url);
  $("stat-prices").textContent = String(scan.prices.length);
  $("stat-tiers").textContent = String(scan.tiers.length);
  $("stat-words").textContent = scan.wordCount.toLocaleString();

  renderChips(
    $("price-chips"),
    scan.prices.slice(0, 12).map((p) => p.display),
    "chip-price",
    "No explicit price tokens found on this page"
  );

  renderChips(
    $("tier-chips"),
    scan.tiers.slice(0, 8),
    "chip-tier",
    "No tier headings detected"
  );

  const suggested = scan.suggestedTag || "pricing";
  $("suggested-tag-hint").textContent = suggested;
  $("select-tag").value = suggested;
  $("input-competitor").value = deriveCompetitorName(scan.url, scan.title);
  $("btn-track").disabled = !isTrackableUrl(scan.url);
}

function renderPlanPill(license, fallbackPlanName = "FREE") {
  const pill = $("plan-pill");
  const planName = String(
    license?.plan_details?.name || license?.plan || fallbackPlanName || "FREE"
  ).toUpperCase();
  pill.textContent = planName;
  pill.classList.toggle("paid", planName !== "FREE");
}

function renderMonitors(monitors) {
  const container = $("monitors-list");
  clearElement(container);
  $("tab-monitor-count").textContent = String(monitors.length);
  $("monitors-quota").textContent = `${monitors.length} active`;

  if (!monitors.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No monitors tracked yet. Use Radar to track any competitor page in 1 click.";
    container.appendChild(empty);
    return;
  }

  for (const m of monitors) {
    const item = document.createElement("div");
    item.className = "list-item";

    const top = document.createElement("div");
    top.className = "item-top";

    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = `${m.competitor_name || "Competitor"} — ${m.label || m.tag || "Page"}`;

    const right = document.createElement("div");
    right.className = "topbar-actions";

    const tag = document.createElement("span");
    tag.className = "tag-pill";
    tag.textContent = String(m.tag || "pricing");

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "btn btn-ghost btn-xs";
    checkBtn.textContent = "Check";
    checkBtn.addEventListener("click", async () => {
      checkBtn.disabled = true;
      checkBtn.textContent = "...";
      try {
        const res = await sendBg({
          type: "COMPETEPULSE_CHECK_MONITOR",
          monitorId: m.id
        });
        const status = res?.checkResult?.status || "checked";
        showToast(`Check complete: ${status}`);
        if (res?.state) applyDashboardState(res.state);
      } catch (err) {
        showToast(err.message, true);
      } finally {
        checkBtn.disabled = false;
        checkBtn.textContent = "Check";
      }
    });

    right.appendChild(tag);
    right.appendChild(checkBtn);
    top.appendChild(title);
    top.appendChild(right);

    const sub = document.createElement("div");
    sub.className = "item-sub";
    sub.textContent = formatShortHost(m.url || "");

    item.appendChild(top);
    item.appendChild(sub);
    container.appendChild(item);
  }
}

function renderDiffs(diffs) {
  const container = $("diffs-list");
  clearElement(container);

  if (!diffs.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No HIGH or MEDIUM diffs detected yet. Baseline snapshots are monitored automatically.";
    container.appendChild(empty);
    return;
  }

  for (const d of diffs) {
    const item = document.createElement("div");
    item.className = "list-item";

    const top = document.createElement("div");
    top.className = "item-top";

    const sev = String(d.severity || "MEDIUM").toUpperCase();
    const sevPill = document.createElement("span");
    sevPill.className = `sev-pill ${sev === "HIGH" ? "sev-high" : "sev-medium"}`;
    sevPill.textContent = sev;

    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = d.competitor_name || d.monitor_label || `Monitor #${d.monitor_id || ""}`;

    const when = document.createElement("span");
    when.className = "hint-text";
    when.textContent = formatRelativeTime(d.created_at || d.detected_at);

    top.appendChild(sevPill);
    top.appendChild(title);
    top.appendChild(when);

    const sub = document.createElement("div");
    sub.className = "item-sub";
    sub.textContent = d.summary || d.change_summary || "Detected pricing or content change";

    item.appendChild(top);
    item.appendChild(sub);
    container.appendChild(item);
  }
}

function applyDashboardState(data) {
  state.monitors = data.monitors || [];
  state.diffs = data.diffs || [];
  state.license = data.license || null;
  renderMonitors(state.monitors);
  renderDiffs(state.diffs);
  if (state.license) {
    renderPlanPill(state.license);
  }
}

async function scanActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    state.activeTab = tab || null;

    if (!tab || !tab.id || !isTrackableUrl(tab.url || "")) {
      renderScanResult({
        url: tab?.url || "",
        title: tab?.title || "Non-web page (open any https:// site)",
        wordCount: 0,
        prices: [],
        tiers: [],
        versions: [],
        suggestedTag: "pricing"
      });
      return;
    }

    const injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["lib/extractor.js", "content.js"]
    });

    const scanResult = injected?.[0]?.result;
    if (scanResult) {
      renderScanResult(scanResult);
    } else {
      renderScanResult({
        url: tab.url,
        title: tab.title || "",
        wordCount: 0,
        prices: [],
        tiers: [],
        versions: [],
        suggestedTag: "pricing"
      });
    }
  } catch (err) {
    const fallbackUrl = state.activeTab?.url || "";
    const fallbackTitle = state.activeTab?.title || "Cannot scan restricted browser page";
    renderScanResult({
      url: fallbackUrl,
      title: fallbackTitle,
      wordCount: 0,
      prices: [],
      tiers: [],
      versions: [],
      suggestedTag: "pricing"
    });
    if (isTrackableUrl(fallbackUrl)) {
      showToast(`Scan fallback: ${err.message}`, true);
    }
  }
}

async function refreshServerState() {
  const statusBadge = $("server-status-badge");
  try {
    const data = await sendBg({
      type: "COMPETEPULSE_GET_STATE",
      serverUrl: state.serverUrl
    });
    applyDashboardState(data);
    statusBadge.textContent = "Connected";
    statusBadge.className = "status-dot ok";
  } catch (err) {
    statusBadge.textContent = "Offline";
    statusBadge.className = "status-dot err";
    showToast(`Server unreachable: ${err.message}`, true);
  }
}

async function handleTrackSubmit(event) {
  event.preventDefault();
  const url = state.scan?.url || state.activeTab?.url || "";
  if (!isTrackableUrl(url)) {
    showToast("Open an http(s) competitor page to track it.", true);
    return;
  }

  const btn = $("btn-track");
  btn.disabled = true;
  btn.textContent = "Tracking & Capturing Baseline...";

  try {
    const res = await sendBg({
      type: "COMPETEPULSE_TRACK_URL",
      serverUrl: state.serverUrl,
      url,
      title: state.scan?.title || state.activeTab?.title || "",
      competitorName: $("input-competitor").value.trim(),
      tag: $("select-tag").value,
      intervalName: "daily"
    });

    if (res?.state) {
      applyDashboardState(res.state);
    }
    showToast("Tracked on CompetePulse! Baseline snapshot captured.");
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Track on CompetePulse";
  }
}

async function handleSaveServer() {
  const raw = $("input-server-url").value.trim();
  const normalized = normalizeServerUrl(raw);
  $("input-server-url").value = normalized;

  // Request optional host permission when using a custom server origin
  if (normalized !== DEFAULT_SERVER_URL) {
    try {
      const originPattern = `${new URL(normalized).origin}/*`;
      const granted = await chrome.permissions.request({ origins: [originPattern] });
      if (!granted) {
        showToast("Permission denied for custom server URL.", true);
        return;
      }
    } catch (err) {
      showToast(`Permission error: ${err.message}`, true);
      return;
    }
  }

  state.serverUrl = normalized;
  await chrome.storage.local.set({ serverUrl: normalized });
  showToast(`Server updated to ${normalized}`);
  await refreshServerState();
}

async function handleActivateLicense(event) {
  event.preventDefault();
  const key = $("input-license-key").value.trim();
  if (!validateLicenseKeyFormat(key)) {
    showToast("Invalid key format. Use your Polar.sh polar_cp_... key.", true);
    return;
  }

  const btn = $("btn-activate-license");
  btn.disabled = true;
  btn.textContent = "...";

  try {
    const res = await sendBg({
      type: "COMPETEPULSE_ACTIVATE_LICENSE",
      licenseKey: key
    });
    const planName = res?.plan_details?.name || res?.plan || "PRO";
    renderPlanPill(res, planName);
    $("license-status").textContent = `Active plan: ${planName}. Key stored locally.`;
    showToast(`Activated ${planName} plan!`);
    await refreshServerState();
  } catch (err) {
    $("license-status").textContent = `Activation failed: ${err.message}`;
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Activate";
  }
}

async function init() {
  // Wire Polar checkout links from single source of truth
  $("link-polar-starter").href = POLAR_CHECKOUT_LINKS.starter;
  $("link-polar-growth").href = POLAR_CHECKOUT_LINKS.growth;

  const stored = await chrome.storage.local.get({
    serverUrl: DEFAULT_SERVER_URL,
    licenseKey: "",
    planName: "FREE"
  });

  state.serverUrl = normalizeServerUrl(stored.serverUrl);
  $("input-server-url").value = state.serverUrl;
  if (stored.licenseKey) {
    $("input-license-key").value = stored.licenseKey;
    $("license-status").textContent = `Saved key (${stored.planName || "ACTIVE"}).`;
  }
  renderPlanPill(null, stored.planName);

  // Tab switching
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  $("btn-toggle-settings").addEventListener("click", () => {
    $("settings-drawer").classList.toggle("hidden");
  });

  $("btn-open-dashboard").addEventListener("click", () => {
    chrome.tabs.create({ url: state.serverUrl });
  });

  $("btn-rescan").addEventListener("click", scanActiveTab);
  $("btn-refresh-monitors").addEventListener("click", refreshServerState);
  $("btn-banner-upgrade").addEventListener("click", () => switchTab("upgrade"));
  $("track-form").addEventListener("submit", handleTrackSubmit);
  $("license-form").addEventListener("submit", handleActivateLicense);
  $("btn-save-server").addEventListener("click", handleSaveServer);
  $("btn-reset-server").addEventListener("click", async () => {
    $("input-server-url").value = DEFAULT_SERVER_URL;
    state.serverUrl = DEFAULT_SERVER_URL;
    await chrome.storage.local.set({ serverUrl: DEFAULT_SERVER_URL });
    showToast("Reset to https://competepulse.iafri.com");
    await refreshServerState();
  });

  await Promise.all([scanActiveTab(), refreshServerState()]);
}

document.addEventListener("DOMContentLoaded", init);
