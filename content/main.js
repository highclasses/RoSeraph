// RoSeraph startup: load settings, add on-page tools for the current page, keyboard shortcut, follow URL changes.
(() => {
  "use strict";

  let lastHref = null;

  function setupPage() {
    lastHref = location.href;
    RS.clearInline();
    const page = RS.page();
    for (const f of RS.features) {
      if (!f.inline || !f.types.includes(page.type)) continue;
      if (f.setting && !RS.settings[f.setting]) continue;
      try {
        f.inline(page);
      } catch (err) {
        console.warn("[RoSeraph] on-page tools failed", err);
      }
    }
    // Remember game visits even when the panel is never opened.
    if (page.type === "game") {
      setTimeout(() => RS.gameData(page.id).catch(() => {}), 1200);
    }
    // Links made by RoSeraph's friend alerts join straight away.
    const params = new URLSearchParams(location.search);
    if (page.type === "game" && page.gameInstanceId && params.get("rs_autojoin") === "1") {
      params.delete("rs_autojoin");
      history.replaceState(null, "", `${location.pathname}?${params}${location.hash}`);
      setTimeout(() => RS.join(page.id, page.gameInstanceId), 800);
    }
    if (RS.isOpen()) RS.render(true);
  }

  document.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === "KeyA" && RS.settings.showButton) {
      e.preventDefault();
      RS.toggle();
    } else if (e.key === "Escape" && RS.isOpen()) {
      RS.toggle(false);
    }
  });

  // Roblox sometimes changes the URL without a full page load (tabs, community pages).
  setInterval(() => {
    if (location.href === lastHref) return;
    const before = lastHref ? new URL(lastHref) : null;
    // Hash-only changes (Roblox's tab routing) keep the current on-page tools.
    if (before && before.pathname === location.pathname && before.search === location.search) {
      lastHref = location.href;
      return;
    }
    setupPage();
  }, 700);

  Promise.all([chrome.storage.sync.get(RS_DEFAULTS), RS.local.get("rs_collapsed", {})]).then(([saved, collapsed]) => {
    RS.settings = { ...RS_DEFAULTS, ...saved };
    RS.collapsed = collapsed || {};
    RS.applyLayout();
    RS.applyTweaks();
    RS.refreshRobux();
    setupPage();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    let settingsChanged = false;
    let inlineChanged = false;
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (!(key in RS_DEFAULTS)) continue;
      RS.settings[key] = newValue ?? RS_DEFAULTS[key];
      settingsChanged = true;
      if (/^inline|^server|joinMethod|friendsInGame|mutualFriends/.test(key)) inlineChanged = true;
    }
    if (!settingsChanged) return;
    RS.applyLayout();
    RS.applyTweaks();
    if (changes.exactRobux?.newValue) RS.refreshRobux();
    if (inlineChanged) setupPage();
    else if (RS.isOpen() && RS.currentTab !== "settings") RS.render(true);
  });
})();
