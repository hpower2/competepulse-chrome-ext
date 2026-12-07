# Chrome Web Store Listing — CompetePulse

## Store Metadata

- **Extension Name (SEO Title, max 75 chars):**
  `CompetePulse — Competitor Price & Changelog Radar`
- **Short Summary (max 132 chars):**
  `Extract competitor pricing tiers on any page & track pricing, changelog, and feature updates in 1 click on CompetePulse.`
- **Category:** `Productivity` (or `Workflow & Planning`)
- **Language:** `English`
- **Homepage URL:** `https://competepulse.iafri.com`
- **Support / Repo URL:** `https://github.com/hpower2/competepulse-chrome-ext`
- **Privacy Policy URL:** `https://github.com/hpower2/competepulse-chrome-ext/blob/main/PRIVACY.md`

---

## Detailed Description (Chrome Web Store)

Never get blindsided by a competitor's quiet pricing hike, tier restructuring, or major feature launch again.

**CompetePulse — Competitor Price & Changelog Radar** turns any browser tab into instant B2B competitive intelligence:

### Instant Zero-Friction Page Radar
Click the CompetePulse icon on any competitor's pricing, changelog, or feature page to immediately extract:
- All detected price points (`$19/mo`, `€29/mo`, `£15/user/mo`, `$1,200/yr`, `USD 99/mo`)
- Plan & tier headings (`Free`, `Starter`, `Pro`, `Growth`, `Enterprise`)
- Page word count & release version signals (`v2.4.0`, etc.)
- Auto-detected monitor category (`pricing`, `changelog`, or `features`)

### 1-Click Continuous Tracking
Send the active tab straight to **CompetePulse** (`https://competepulse.iafri.com`, or your own self-hosted server in Settings) with a single click:
- Captures an immediate baseline snapshot
- Tracks ongoing changes automatically
- Displays your live tracked monitors and recent **HIGH / MEDIUM** severity diffs right inside the popup

### Built for B2B Product, RevOps & Founding Teams
- **Free Tier:** Instant on-page price/tier radar + starter monitoring
- **Starter ($19/mo):** 25 monitors, hourly pricing & changelog checks, Slack/Discord/Telegram webhook alerts
- **Growth ($49/mo):** 100 monitors, priority diff severity & executive digests, multi-team routing

Upgrade anytime via Polar.sh and activate your `polar_cp_...` license key directly inside the extension.

### Privacy & Security First
- Manifest V3 with minimal permissions (`activeTab`, `storage`, `scripting`)
- Zero background browsing surveillance — pages are only scanned when you explicitly click the extension icon
- Zero `eval`, zero remote code execution, zero third-party ad trackers

---

## Chrome Web Store Permissions Justification

Use the exact explanations below in the **Privacy practices** tab of the Chrome Web Store Developer Dashboard:

1. **Single Purpose Description:**
   > Extracts pricing tokens, plan tier headings, and page metadata from the user's active tab on demand and lets the user track competitor pricing, changelog, and feature pages on CompetePulse (`https://competepulse.iafri.com`).

2. **`activeTab` justification:**
   > Required to read the active tab's URL, title, and visible page text only when the user explicitly clicks the CompetePulse extension icon to scan or track a competitor page.

3. **`scripting` justification:**
   > Required to inject the local, bundled `lib/extractor.js` and `content.js` scripts on demand into the currently active tab when the user opens the popup or clicks "Scan". No remote code is ever fetched or executed.

4. **`storage` justification:**
   > Required to persist the user's CompetePulse server URL (default `https://competepulse.iafri.com`), active plan label, and optional Polar.sh license key locally in `chrome.storage.local`.

5. **Host Permissions (`https://competepulse.iafri.com/*` + optional custom server):**
   > Required to communicate with the CompetePulse API (`/api/monitors`, `/api/diffs`, `/api/stats`, `/api/license/activate`, `/api/health`) to create monitors, retrieve recent diffs, and validate license keys. Optional host permissions are requested only if the user explicitly configures a custom self-hosted CompetePulse server URL in Settings.

6. **Data Usage Disclosures:**
   - **Web history / browsing activity:** Not collected. Only the specific URL the user explicitly submits via "Track on CompetePulse" is sent to the CompetePulse server.
   - **Remote code:** No remote code is used. All JavaScript is bundled inside the extension package.
   - **Data sale / ads / creditworthiness:** None.

---

## Chrome Web Store Submission Checklist

- [ ] Upload `~/Downloads/competepulse-chrome-ext-v1.0.0.zip` in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
- [ ] Paste SEO Title, Short Summary, and Detailed Description from `STORE_LISTING.md`
- [ ] Upload Store Icon (`icons/icon128.png`) and 1–3 popup screenshots (`1280x800` or `640x400`)
- [ ] Fill out **Privacy practices** using the permission justifications above
- [ ] Link Privacy Policy URL: `https://github.com/hpower2/competepulse-chrome-ext/blob/main/PRIVACY.md`
- [ ] Verify Polar.sh checkout links (`$19/mo` Starter, `$49/mo` Growth) and live `https://competepulse.iafri.com` health
- [ ] Submit for Chrome Web Store review
