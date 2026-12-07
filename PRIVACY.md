# Privacy Policy — CompetePulse Chrome Extension

**Effective Date:** December 7, 2026

CompetePulse ("we", "our", or "us") respects your privacy. This policy describes how the **CompetePulse — Competitor Price & Changelog Radar** Chrome extension handles data.

## 1. On-Demand Scanning Only
The extension does **not** run in the background on every website you visit, does **not** record browsing history, and does **not** collect personal web activity. When you click the extension icon, it inspects only the currently active tab locally in your browser to extract visible pricing tokens, plan tier headings, and word count.

## 2. Explicit Data Transmission
No page URL or title leaves your browser until you explicitly click **"Track on CompetePulse"** (or **"Activate"** for a license key). When you submit a page to track, the extension sends only:
- The active tab's URL
- The page title / competitor label
- The selected monitor tag (`pricing`, `changelog`, or `features`)

This payload is transmitted over HTTPS to `https://competepulse.iafri.com` (or the custom server URL you configure in Settings).

## 3. Local Storage
The extension uses `chrome.storage.local` solely to store:
- Your configured CompetePulse server URL
- Your optional Polar.sh license key and active plan label

## 4. Third-Party Payments
Upgrades to Starter (`$19/mo`) and Growth (`$49/mo`) are processed externally by **Polar.sh** (`buy.polar.sh`). The extension never collects or stores credit card or payment details.

## 5. No Data Selling or Tracking
We do not sell user data, run third-party analytics/ad SDKs, or execute remote code inside the extension.

## 6. Contact
Questions or data deletion requests: open an issue at `https://github.com/hpower2/competepulse-chrome-ext` or visit `https://competepulse.iafri.com`.
