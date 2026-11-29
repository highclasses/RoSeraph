// RoSeraph site tweaks: exact Robux in the top bar, streamer mode, hiding ad banners.
(() => {
  "use strict";

  const style = document.createElement("style");
  style.id = "roseraph-tweaks";

  const STREAMER_CSS = `
    #nav-robux-amount, #rs-nav-rap, #nav-robux-balance, .rbx-robux-balance,
    .age-bracket-label-username, #navigation .text-header.dynamic-ellipsis-item,
    .user-name-container, [data-testid="navigation-user-name"] { filter: blur(7px) !important; transition: filter .15s; }
    #nav-robux-amount:hover, .age-bracket-label-username:hover { filter: blur(7px) !important; }
  `;
  const ADS_CSS = `
    .ad, .ads-container, .abp, .profile-ads-container, iframe.ads-iframe, iframe[src*="/user-sponsorship/"],
    #Skyscraper-Abp-Left, #Skyscraper-Abp-Right, #Leaderboard-Abp, [id^="AdvertisingLeaderboard"], #sponsored-catalog-items { display: none !important; }
  `;

  // Your name as highlighted text: hidden behind a blur wherever it appears (also used inside RoSeraph's own UI).
  RS.NAME_BLUR_CSS = `
    ::highlight(rs-name) { color: transparent; text-shadow: 0 0 9px rgba(128,128,128,.95); }
    [data-rs-blur] { filter: blur(6px) !important; }
  `;

  RS.applyTweaks = () => {
    const s = RS.settings;
    style.textContent = `${s.streamerMode ? STREAMER_CSS + RS.NAME_BLUR_CSS : ""}${s.hideAds ? ADS_CSS : ""}`;
    if (!style.isConnected) (document.head || document.documentElement).append(style);
    applyRobux();
    scheduleNameScan();
  };

  // ---------- streamer mode: hide your username, display name and user ID everywhere they appear
  // Uses the CSS Custom Highlight API, so Roblox's page is never edited, only painted over.
  let nameRe = null;
  let namesFor = null;

  async function loadNames() {
    const me = RS.myId();
    if (!me || namesFor === me) return;
    namesFor = me;
    const meta = document.querySelector('meta[name="user-data"]');
    let list = [meta?.dataset.name, meta?.dataset.displayname];
    if (!list[0]) {
      try {
        const u = await RS.getJson("https://users.roblox.com/v1/users/authenticated", { tries: 1 });
        list = [u.name, u.displayName];
      } catch { /* fall back to the ID only */ }
    }
    const words = [...new Set(list.filter((n) => n && n.length >= 2))].sort((a, b) => b.length - a.length);
    const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = [];
    if (words.length) parts.push(`(?<![\\p{L}\\p{N}_])(?:${words.map(esc).join("|")})(?![\\p{L}\\p{N}_])`);
    parts.push(`(?<!\\d)${me}(?!\\d)`);
    nameRe = new RegExp(parts.join("|"), "giu");
    scheduleNameScan();
  }

  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
  const watched = new WeakSet();
  const observer = new MutationObserver(() => scheduleNameScan());
  let scanTimer = null;
  let titleOriginal = null;
  let titleOurs = null;

  function scheduleNameScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(scanNames, 250);
  }

  function watch(root) {
    if (watched.has(root)) return;
    watched.add(root);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
  }

  function scanNames() {
    scanTimer = null;
    const on = RS.settings.streamerMode && nameRe && globalThis.CSS?.highlights;
    if (!on) {
      globalThis.CSS?.highlights?.delete("rs-name");
      for (const n of document.querySelectorAll("[data-rs-blur]")) delete n.dataset.rsBlur;
      if (titleOurs && document.title === titleOurs) document.title = titleOriginal;
      titleOurs = null;
      return;
    }
    const roots = [document.body];
    for (const h of document.querySelectorAll(".rs-inline-host, #roseraph-root")) if (h.shadowRoot) roots.push(h.shadowRoot);
    const ranges = [];
    for (const root of roots) {
      if (!root) continue;
      watch(root);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (SKIP.has(n.parentNode?.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = n.data;
        if (t.length < 2) continue;
        nameRe.lastIndex = 0;
        for (let m = nameRe.exec(t); m; m = nameRe.exec(t)) {
          const r = new Range();
          r.setStart(n, m.index);
          r.setEnd(n, m.index + m[0].length);
          ranges.push(r);
        }
      }
    }
    CSS.highlights.set("rs-name", new Highlight(...ranges));

    // Text boxes (search, settings) can't be highlighted, so blur the whole box when it holds your name.
    for (const input of document.querySelectorAll("input:not([type=password]), textarea")) {
      nameRe.lastIndex = 0;
      const hit = nameRe.test(input.value || "");
      if (hit) input.dataset.rsBlur = "";
      else if (input.dataset.rsBlur != null) delete input.dataset.rsBlur;
    }

    // The browser tab title (profile pages are titled with your name).
    nameRe.lastIndex = 0;
    if (document.title !== titleOurs && nameRe.test(document.title)) {
      titleOriginal = document.title;
      nameRe.lastIndex = 0;
      titleOurs = document.title.replace(nameRe, "•••");
      document.title = titleOurs;
    }
  }

  document.addEventListener("input", scheduleNameScan, true);
  setInterval(loadNames, 2000);
  setInterval(scheduleNameScan, 4000); // catches anything the observers miss (new shadow roots, late text)
  loadNames();

  // ---------- exact Robux
  let robux = null;
  let originalText = null;

  async function refreshRobux() {
    const me = RS.myId();
    if (!me || !RS.settings.exactRobux) return;
    try {
      const d = await RS.getJson(`https://economy.roblox.com/v1/users/${me}/currency`, { tries: 1 });
      if (typeof d?.robux === "number") robux = d.robux;
    } catch { /* keep last value */ }
    applyRobux();
  }

  function applyRobux() {
    const node = document.getElementById("nav-robux-amount");
    if (!node) return;
    if (RS.settings.exactRobux && robux != null) {
      const text = robux.toLocaleString();
      if (node.textContent !== text) {
        if (originalText == null) originalText = node.textContent;
        node.textContent = text;
        node.title = `${text} Robux (exact, via RoSeraph)`;
      }
    } else if (originalText != null && node.textContent !== originalText) {
      node.textContent = originalText;
      originalText = null;
    }
  }

  RS.refreshRobux = refreshRobux;
  setInterval(applyRobux, 1500);
  setInterval(refreshRobux, 60000);
})();
