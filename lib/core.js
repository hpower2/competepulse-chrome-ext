export const DEFAULT_SERVER_URL = "https://competepulse.iafri.com";

export const POLAR_CHECKOUT_LINKS = Object.freeze({
  starter: "https://buy.polar.sh/polar_cl_KPnlkf29LNkjdwiPMBpOlVFalPXIdjrtHc71Q0Tsl1q",
  growth: "https://buy.polar.sh/polar_cl_NfXFxOncYm1FKonUopUzVF7SqQxkJIsSMFOYV2pJINn"
});

export const VALID_TAGS = Object.freeze(["pricing", "changelog", "features"]);

export function normalizeServerUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return DEFAULT_SERVER_URL;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return DEFAULT_SERVER_URL;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return DEFAULT_SERVER_URL;
    }
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`.replace(/\/+$/, "");
  } catch {
    return DEFAULT_SERVER_URL;
  }
}

export function isTrackableUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function deriveCompetitorName(rawUrl, fallbackTitle = "") {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./i, "");
    const parts = host.split(".").filter(Boolean);
    const base = parts.length >= 2 ? parts[parts.length - 2] : parts[0] || "";
    if (base) {
      return base
        .split(/[-_]+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    }
  } catch {
    // fallback below
  }

  const cleanTitle = String(fallbackTitle || "")
    .split(/[|\-–—:]/)[0]
    .trim();
  return cleanTitle.slice(0, 48) || "Competitor";
}

export function sanitizeTag(tag) {
  const lower = String(tag || "").trim().toLowerCase();
  return VALID_TAGS.includes(lower) ? lower : "pricing";
}

export function buildMonitorPayload({
  url,
  title = "",
  tag = "pricing",
  competitorName = "",
  intervalName = "daily"
}) {
  if (!isTrackableUrl(url)) {
    throw new Error("A valid http(s) URL is required to track a competitor page.");
  }

  const normalizedTag = sanitizeTag(tag);
  const compName = (competitorName || "").trim() || deriveCompetitorName(url, title);
  const cleanTitle = String(title || "").replace(/\s+/g, " ").trim();
  const label =
    cleanTitle.slice(0, 80) ||
    `${compName} ${normalizedTag.charAt(0).toUpperCase() + normalizedTag.slice(1)}`;
  const safeInterval = intervalName === "hourly" ? "hourly" : "daily";

  return {
    competitor_name: compName.slice(0, 64),
    label,
    url: url.trim(),
    tag: normalizedTag,
    interval_name: safeInterval
  };
}

export function validateLicenseKeyFormat(rawKey) {
  if (!rawKey || typeof rawKey !== "string") return false;
  const key = rawKey.trim();
  if (key.length < 8 || key.length > 128) return false;
  return /^(polar_cp_[A-Za-z0-9_-]{4,}|CP-[A-Z0-9-]{4,}|[A-Za-z0-9_-]{12,})$/.test(key);
}

export function filterRecentImportantDiffs(diffs, limit = 10) {
  if (!Array.isArray(diffs)) return [];
  const rank = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  return diffs
    .filter((d) => {
      const sev = String(d?.severity || "").toUpperCase();
      return sev === "HIGH" || sev === "MEDIUM";
    })
    .sort((a, b) => {
      const timeA = Date.parse(a?.created_at || a?.detected_at || "") || 0;
      const timeB = Date.parse(b?.created_at || b?.detected_at || "") || 0;
      if (timeB !== timeA) return timeB - timeA;
      return (
        (rank[String(b?.severity || "").toUpperCase()] || 0) -
        (rank[String(a?.severity || "").toUpperCase()] || 0)
      );
    })
    .slice(0, limit);
}

export function formatShortHost(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
    const combined = `${parsed.hostname.replace(/^www\./i, "")}${path}`;
    return combined.length > 44 ? `${combined.slice(0, 41)}...` : combined;
  } catch {
    return String(rawUrl || "").slice(0, 44);
  }
}

export function formatRelativeTime(isoString, nowMs = Date.now()) {
  if (!isoString) return "just now";
  const ts = Date.parse(isoString);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}
