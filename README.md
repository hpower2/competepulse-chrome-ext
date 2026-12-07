# CompetePulse — Competitor Price & Changelog Radar (Chrome Extension)

Manifest V3 B2B Chrome Extension for [**CompetePulse**](https://competepulse.iafri.com) — instantly extract competitor pricing points and plan tiers on any webpage, and track pricing, changelog, or feature updates in 1 click.

## Features
- **Instant On-Page Pricing & Tier Radar:** Click the extension icon on any competitor page to extract multi-currency price points (`$19/mo`, `€29/mo`, `£15/user/mo`, `$1,200/yr`), SaaS plan tier headings, word count, and changelog release versions.
- **1-Click Track on CompetePulse:** Sends the active tab's URL, title, competitor name, and tag (`pricing` / `changelog` / `features`) straight to `https://competepulse.iafri.com/api/monitors` (or your custom self-hosted server in Settings) and captures an immediate baseline snapshot.
- **Live Monitors & Diff Feed:** View active tracked monitors, trigger on-demand checks, and inspect recent `HIGH` / `MEDIUM` severity diffs directly in the popup.
- **Built-In Polar.sh Upgrade & License Activation:**
  - [Starter — $19/mo](https://buy.polar.sh/polar_cl_KPnlkf29LNkjdwiPMBpOlVFalPXIdjrtHc71Q0Tsl1q)
  - [Growth — $49/mo](https://buy.polar.sh/polar_cl_NfXFxOncYm1FKonUopUzVF7SqQxkJIsSMFOYV2pJINn)
- **Chrome Web Store Security Hygiene:** Manifest V3, minimal permissions (`activeTab`, `storage`, `scripting`), strict CSP (`script-src 'self'`), zero `eval`, zero remote code execution, 100% XSS-safe `textContent` DOM rendering.

## Local Development

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this directory.

## Running Automated Tests

```bash
node --test tests/extension.test.mjs
```

## Packaging for Chrome Web Store

```bash
bash scripts/package.sh
```

Generates a clean, store-ready ZIP at `~/Downloads/competepulse-chrome-ext-v1.0.0.zip`. See [STORE_LISTING.md](./STORE_LISTING.md) for Chrome Web Store copy and permission justifications.
