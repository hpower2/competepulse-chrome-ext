(() => {
  const TIER_KEYWORDS = [
    "free",
    "hobby",
    "personal",
    "starter",
    "basic",
    "essential",
    "essentials",
    "standard",
    "plus",
    "pro",
    "professional",
    "growth",
    "team",
    "teams",
    "business",
    "scale",
    "enterprise",
    "custom",
    "unlimited",
    "agency",
    "ultimate"
  ];

  // Matches $19, $19.99/mo, $1,200/year, €29/month, £15/user/mo, USD 49/mo, etc.
  const PRICE_REGEX =
    /(?:(?<sym>[$€£¥])\s?(?<num1>\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)|(?<code>USD|EUR|GBP)\s?(?<num2>\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?))(?:\s*(?:\/|per\s+)(?<unit>user|seat|member|month|mo|yr|year|annually|wk|week|day|credit|request|1k))?(?:\s*(?:\/|per\s+)(?<unit2>month|mo|yr|year|annually))?/gi;

  const VERSION_REGEX = /\bv\d+\.\d+(?:\.\d+)?\b/gi;

  function normalizeCadence(unit1, unit2) {
    const combined = `${unit1 || ""} ${unit2 || ""}`.toLowerCase();
    if (/\b(mo|month)\b/.test(combined)) return "monthly";
    if (/\b(yr|year|annually)\b/.test(combined)) return "yearly";
    if (/\b(wk|week)\b/.test(combined)) return "weekly";
    if (/\b(day)\b/.test(combined)) return "daily";
    if (/\b(user|seat|member|credit|request|1k)\b/.test(combined)) return "usage";
    return "one-time";
  }

  function formatDisplayPrice(symbol, amountStr, unit1, unit2) {
    let suffix = "";
    const u1 = (unit1 || "").toLowerCase();
    const u2 = (unit2 || "").toLowerCase();
    if (u1 && u2) {
      const short1 = u1 === "month" ? "mo" : u1 === "year" ? "yr" : u1;
      const short2 = u2 === "month" ? "mo" : u2 === "year" || u2 === "annually" ? "yr" : u2;
      suffix = `/${short1}/${short2}`;
    } else if (u1) {
      const short1 =
        u1 === "month" ? "mo" : u1 === "year" || u1 === "annually" ? "yr" : u1 === "week" ? "wk" : u1;
      suffix = `/${short1}`;
    }
    return `${symbol}${amountStr}${suffix}`;
  }

  function extractPrices(text) {
    if (!text || typeof text !== "string") return [];
    const seen = new Set();
    const results = [];
    PRICE_REGEX.lastIndex = 0;

    let match;
    while ((match = PRICE_REGEX.exec(text)) !== null) {
      const groups = match.groups || {};
      const codeMap = { USD: "$", EUR: "€", GBP: "£" };
      const symbol = groups.sym || codeMap[(groups.code || "").toUpperCase()] || "$";
      const amountStr = groups.num1 || groups.num2 || "";
      if (!amountStr) continue;

      const numeric = Number.parseFloat(amountStr.replace(/,/g, ""));
      if (!Number.isFinite(numeric)) continue;
      // Ignore obvious noise like years or huge unformatted numbers (> 100k without cadence)
      if (numeric > 100000 && !groups.unit) continue;

      const display = formatDisplayPrice(symbol, amountStr, groups.unit, groups.unit2);
      const dedupeKey = display.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      results.push({
        raw: match[0].trim(),
        display,
        currency: symbol,
        amount: numeric,
        cadence: normalizeCadence(groups.unit, groups.unit2)
      });

      if (results.length >= 24) break;
    }

    return results;
  }

  function extractTiers(headings) {
    if (!Array.isArray(headings)) return [];
    const seen = new Set();
    const tiers = [];

    for (const rawHeading of headings) {
      if (typeof rawHeading !== "string") continue;
      const clean = rawHeading.replace(/\s+/g, " ").trim();
      if (!clean || clean.length > 42) continue;

      const words = clean
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter(Boolean);

      const matchesTier = words.some((w) => TIER_KEYWORDS.includes(w));
      if (!matchesTier) continue;

      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tiers.push(clean);

      if (tiers.length >= 10) break;
    }

    return tiers;
  }

  function countWords(text) {
    if (!text || typeof text !== "string") return 0;
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).filter(Boolean).length;
  }

  function detectVersions(text) {
    if (!text || typeof text !== "string") return [];
    const matches = text.match(VERSION_REGEX) || [];
    return [...new Set(matches.map((v) => v.toLowerCase()))].slice(0, 8);
  }

  function suggestTag({ url = "", title = "", prices = [], versions = [] }) {
    const hay = `${url} ${title}`.toLowerCase();
    if (/pricing|plans|billing|upgrade|subscribe/.test(hay) || prices.length >= 2) {
      return "pricing";
    }
    if (/changelog|release|whats-new|updates|releases/.test(hay) || versions.length >= 2) {
      return "changelog";
    }
    return "features";
  }

  function extractPageIntelligence({ text = "", headings = [], title = "", url = "" } = {}) {
    const prices = extractPrices(text);
    const tiers = extractTiers(headings);
    const wordCount = countWords(text);
    const versions = detectVersions(text);
    const suggestedTag = suggestTag({ url, title, prices, versions });

    return {
      url: String(url || ""),
      title: String(title || "").trim(),
      wordCount,
      prices,
      tiers,
      versions,
      suggestedTag,
      scannedAt: new Date().toISOString()
    };
  }

  globalThis.CompetePulseExtractor = {
    extractPrices,
    extractTiers,
    countWords,
    detectVersions,
    suggestTag,
    extractPageIntelligence
  };
})();
