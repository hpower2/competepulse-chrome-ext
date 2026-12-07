import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_SERVER_URL,
  POLAR_CHECKOUT_LINKS,
  buildMonitorPayload,
  deriveCompetitorName,
  filterRecentImportantDiffs,
  formatRelativeTime,
  formatShortHost,
  isTrackableUrl,
  normalizeServerUrl,
  validateLicenseKeyFormat
} from "../lib/core.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadExtractor() {
  const code = fs.readFileSync(path.join(ROOT, "lib/extractor.js"), "utf8");
  const sandbox = { globalThis: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox.globalThis.CompetePulseExtractor;
}

const extractor = loadExtractor();

test("MV3 manifest compliance, icons, and minimal permissions", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, "CompetePulse — Competitor Price & Changelog Radar");
  assert.equal(manifest.action.default_popup, "popup.html");
  assert.equal(manifest.background.service_worker, "background.js");
  assert.equal(manifest.background.type, "module");

  // Minimal permissions only
  assert.deepEqual([...manifest.permissions].sort(), ["activeTab", "scripting", "storage"]);
  assert.deepEqual(manifest.host_permissions, ["https://competepulse.iafri.com/*"]);
  assert.ok(!manifest.permissions.includes("tabs"));
  assert.ok(!manifest.permissions.includes("cookies"));
  assert.ok(!manifest.host_permissions.includes("<all_urls>"));

  // Strict CSP
  assert.equal(manifest.content_security_policy.extension_pages, "script-src 'self'; object-src 'self';");

  // Icons exist and are valid PNGs
  for (const size of ["16", "48", "128"]) {
    const iconRel = manifest.icons[size];
    assert.ok(iconRel, `Missing icon for size ${size}`);
    const iconAbs = path.join(ROOT, iconRel);
    assert.ok(fs.existsSync(iconAbs), `Icon file missing: ${iconRel}`);
    const bytes = fs.readFileSync(iconAbs);
    assert.equal(bytes[0], 0x89);
    assert.equal(bytes[1], 0x50);
    assert.equal(bytes[2], 0x4e);
    assert.equal(bytes[3], 0x47);
  }
});

test("Security & XSS hygiene audit across all extension source files", () => {
  const files = [
    "popup.html",
    "popup.js",
    "content.js",
    "background.js",
    "lib/core.js",
    "lib/extractor.js"
  ];

  const forbiddenPatterns = [
    { name: "eval()", regex: /\beval\s*\(/ },
    { name: "new Function()", regex: /\bnew\s+Function\s*\(/ },
    { name: "innerHTML", regex: /\.innerHTML\b/ },
    { name: "outerHTML", regex: /\.outerHTML\b/ },
    { name: "insertAdjacentHTML", regex: /\.insertAdjacentHTML\b/ },
    { name: "document.write", regex: /\bdocument\.write\s*\(/ },
    { name: "remote script tag", regex: /<script[^>]+src=["']https?:/i },
    { name: "hardcoded secret", regex: /(sk_live_|polar_oat_|ghp_|AKIA[0-9A-Z]{16})/ }
  ];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    for (const rule of forbiddenPatterns) {
      assert.equal(
        rule.regex.test(content),
        false,
        `Security violation in ${rel}: found ${rule.name}`
      );
    }
  }

  // Ensure popup.html has zero inline event handlers
  const popupHtml = fs.readFileSync(path.join(ROOT, "popup.html"), "utf8");
  assert.equal(/\son[a-z]+\s*=/i.test(popupHtml), false, "Inline event handler found in popup.html");
});

test("Polar.sh live checkout links are wired accurately", () => {
  assert.equal(
    POLAR_CHECKOUT_LINKS.starter,
    "https://buy.polar.sh/polar_cl_KPnlkf29LNkjdwiPMBpOlVFalPXIdjrtHc71Q0Tsl1q"
  );
  assert.equal(
    POLAR_CHECKOUT_LINKS.growth,
    "https://buy.polar.sh/polar_cl_NfXFxOncYm1FKonUopUzVF7SqQxkJIsSMFOYV2pJINn"
  );

  const popupHtml = fs.readFileSync(path.join(ROOT, "popup.html"), "utf8");
  assert.ok(popupHtml.includes(POLAR_CHECKOUT_LINKS.starter));
  assert.ok(popupHtml.includes(POLAR_CHECKOUT_LINKS.growth));
});

test("Extractor parses multi-currency prices, cadences, and deduplicates", () => {
  const sampleText = `
    Simple transparent pricing for modern teams.
    Starter $19/mo billed monthly. Growth $49/month.
    European plan €29/month or £15/user/mo.
    Annual Enterprise $1,200/year. Duplicate $19/mo ignored.
    Also supports USD 99/mo API add-on.
  `;

  const prices = extractor.extractPrices(sampleText);
  const displays = prices.map((p) => p.display);

  assert.deepEqual(Array.from(displays), [
    "$19/mo",
    "$49/mo",
    "€29/mo",
    "£15/user/mo",
    "$1,200/yr",
    "$99/mo"
  ]);

  assert.equal(prices[0].amount, 19);
  assert.equal(prices[0].cadence, "monthly");
  assert.equal(prices[4].amount, 1200);
  assert.equal(prices[4].cadence, "yearly");
});

test("Extractor detects SaaS tier headings, word count, versions, and suggested tags", () => {
  const pricingIntel = extractor.extractPageIntelligence({
    url: "https://linear.app/pricing",
    title: "Linear – Pricing",
    text: "Free $0/mo Standard $8/user/mo Plus $14/user/mo Enterprise custom pricing for scale.",
    headings: ["Pricing", "Free", "Standard", "Plus", "Enterprise", "Frequently Asked Questions"]
  });

  assert.equal(pricingIntel.suggestedTag, "pricing");
  assert.deepEqual(Array.from(pricingIntel.tiers), ["Free", "Standard", "Plus", "Enterprise"]);
  assert.equal(pricingIntel.prices.length, 3);
  assert.ok(pricingIntel.wordCount >= 10);

  const changelogIntel = extractor.extractPageIntelligence({
    url: "https://acme.dev/changelog",
    title: "Acme Changelog",
    text: "Released v2.4.0 with faster sync and v2.5.1 hotfix for webhooks.",
    headings: ["Changelog", "v2.5.1"]
  });

  assert.equal(changelogIntel.suggestedTag, "changelog");
  assert.deepEqual(Array.from(changelogIntel.versions), ["v2.4.0", "v2.5.1"]);

  const featuresIntel = extractor.extractPageIntelligence({
    url: "https://acme.dev/features",
    title: "Acme Platform Features",
    text: "Automated workflows and team permissions for B2B operations.",
    headings: ["Workflows", "Permissions"]
  });

  assert.equal(featuresIntel.suggestedTag, "features");
});

test("buildMonitorPayload formats CompetePulse API payload and rejects unsafe URLs", () => {
  const payload = buildMonitorPayload({
    url: "https://stripe.com/pricing",
    title: "Pricing & Fees | Stripe",
    tag: "pricing"
  });

  assert.deepEqual(payload, {
    competitor_name: "Stripe",
    label: "Pricing & Fees | Stripe",
    url: "https://stripe.com/pricing",
    tag: "pricing",
    interval_name: "daily"
  });

  // Invalid tag falls back cleanly to pricing
  const fallback = buildMonitorPayload({
    url: "https://linear.app/changelog",
    title: "",
    tag: "unknown_tag",
    competitorName: "Linear App",
    intervalName: "hourly"
  });
  assert.equal(fallback.tag, "pricing");
  assert.equal(fallback.competitor_name, "Linear App");
  assert.equal(fallback.interval_name, "hourly");

  // Rejects non-http(s) URLs
  assert.throws(() => buildMonitorPayload({ url: "chrome://extensions" }));
  assert.throws(() => buildMonitorPayload({ url: "javascript:alert(1)" }));
  assert.throws(() => buildMonitorPayload({ url: "file:///etc/passwd" }));
});

test("Server URL normalization, license validation, and diff filtering", () => {
  assert.equal(normalizeServerUrl(""), DEFAULT_SERVER_URL);
  assert.equal(normalizeServerUrl("https://competepulse.iafri.com///"), DEFAULT_SERVER_URL);
  assert.equal(normalizeServerUrl("https://selfhosted.example.com/cp/"), "https://selfhosted.example.com/cp");
  assert.equal(normalizeServerUrl("javascript:alert(1)"), DEFAULT_SERVER_URL);

  assert.equal(isTrackableUrl("https://vercel.com/pricing"), true);
  assert.equal(isTrackableUrl("chrome://settings"), false);

  assert.equal(deriveCompetitorName("https://www.notion.so/pricing"), "Notion");
  assert.equal(formatShortHost("https://www.linear.app/pricing"), "linear.app/pricing");

  assert.equal(validateLicenseKeyFormat("polar_cp_abc12345"), true);
  assert.equal(validateLicenseKeyFormat("CP-STARTER-DEMO1"), true);
  assert.equal(validateLicenseKeyFormat("short"), false);
  assert.equal(validateLicenseKeyFormat("<script>alert(1)</script>"), false);

  const diffs = filterRecentImportantDiffs([
    { id: 1, severity: "LOW", created_at: "2026-12-07T08:00:00Z" },
    { id: 2, severity: "MEDIUM", created_at: "2026-12-07T06:00:00Z" },
    { id: 3, severity: "HIGH", created_at: "2026-12-07T07:00:00Z" }
  ]);
  assert.deepEqual(
    diffs.map((d) => d.id),
    [3, 2]
  );

  assert.equal(formatRelativeTime("2026-12-07T07:30:00Z", Date.parse("2026-12-07T08:00:00Z")), "30m ago");
});
