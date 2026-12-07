(() => {
  function scanCurrentPage() {
    const extractor = globalThis.CompetePulseExtractor;
    const rawText = document.body ? document.body.innerText || "" : "";
    const headingNodes = document.querySelectorAll("h1, h2, h3, h4, [data-tier], [class*='plan'], [class*='tier']");
    const headings = [];
    for (const el of headingNodes) {
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (txt && txt.length <= 48) {
        headings.push(txt);
      }
      if (headings.length >= 120) break;
    }

    const input = {
      text: rawText.slice(0, 150000),
      headings,
      title: document.title || "",
      url: window.location.href || ""
    };

    if (extractor && typeof extractor.extractPageIntelligence === "function") {
      return extractor.extractPageIntelligence(input);
    }

    return {
      url: input.url,
      title: input.title,
      wordCount: 0,
      prices: [],
      tiers: [],
      versions: [],
      suggestedTag: "pricing",
      scannedAt: new Date().toISOString()
    };
  }

  if (
    typeof chrome !== "undefined" &&
    chrome.runtime &&
    chrome.runtime.onMessage &&
    !globalThis.__COMPETEPULSE_LISTENER_ATTACHED__
  ) {
    globalThis.__COMPETEPULSE_LISTENER_ATTACHED__ = true;
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message && message.type === "COMPETEPULSE_SCAN_PAGE") {
        sendResponse({ ok: true, data: scanCurrentPage() });
      }
      return false;
    });
  }

  // Return value is captured directly by chrome.scripting.executeScript
  return scanCurrentPage();
})();
