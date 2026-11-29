// RoSeraph site-wide extras that work on every roblox.com page:
//  - Play / smallest-server buttons when you hover a game tile (home, charts, search, profiles, communities)
//  - your total RAP next to Robux in the top bar
//  - RAP on limited items in inventories and profile collections
//  - dollar value when you hover a Robux price
//  - "/" jumps to Roblox's search box
(() => {
  "use strict";
  const { el } = RS;

  const style = el("style", { id: "roseraph-extras" });
  style.textContent = `
    .rs-tj-rel { position: relative !important; }
    .rs-tilejoin { position: absolute; left: 6px; right: 6px; bottom: 6px; z-index: 5; display: flex; gap: 4px;
      opacity: 0; transform: translateY(4px); transition: opacity .12s ease, transform .12s ease; pointer-events: none; }
    a[data-rs-tj]:hover .rs-tilejoin, .rs-tilejoin:focus-within { opacity: 1; transform: none; pointer-events: auto; }
    .rs-tilejoin button { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
      height: 30px; border-radius: 8px; cursor: pointer; font: 600 12px/1 "Builder Sans", "Segoe UI", system-ui, sans-serif; box-shadow: 0 1px 4px rgba(0,0,0,.25); }
    .rs-tilejoin .rs-tj-play { flex: 1; background: #335fff; color: #fff; }
    .rs-tilejoin .rs-tj-play:hover { background: #2a50e0; }
    .rs-tilejoin .rs-tj-small { width: 30px; flex: none; background: #fff; color: #393b3d; }
    .rs-tilejoin .rs-tj-small:hover { background: #f2f4f5; }
    .rs-tilejoin svg { width: 14px; height: 14px; }
    #rs-nav-rap { margin-left: 8px; font-size: 12px; font-weight: 600; opacity: .75; white-space: nowrap; }
    .rs-inv-rap { display: block; margin-top: 2px; font-size: 12px; font-weight: 600; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  `;
  (document.head || document.documentElement).append(style);

  const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${RS.ICONS[name]}</svg>`;

  // ------------------------------------------------------------------ play buttons on game tiles

  function placeFromHref(href) {
    let u;
    try {
      u = new URL(href, location.href);
    } catch {
      return null;
    }
    if (u.origin !== location.origin && !/(^|\.)roblox\.com$/i.test(u.hostname)) return null;
    const path = u.pathname.replace(/^\/[a-z]{2}(?:-[a-z]{2,4})?(?=\/)/i, "");
    const m = path.match(/^\/games\/(\d+)/i);
    if (m) return m[1];
    if (/^\/games\/start/i.test(path) && /^\d+$/.test(u.searchParams.get("placeId") || "")) return u.searchParams.get("placeId");
    return null;
  }

  function addTileButtons(a, placeId) {
    const img = a.querySelector("img");
    if (!img || img.getBoundingClientRect().width < 90) return; // only real tiles, not small icons (checked again next hover)
    a.dataset.rsTj = placeId;
    const box = img.parentElement && img.parentElement !== a ? img.parentElement : a;
    if (getComputedStyle(box).position === "static") box.classList.add("rs-tj-rel");
    // Keep presses on our buttons away from Roblox's own card and carousel handlers.
    const guard = (e) => e.stopPropagation();
    const make = (cls, title, html, onclick) => {
      const b = el("button", { class: cls, type: "button", title, "aria-label": title, html });
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        onclick();
      });
      for (const evt of ["mousedown", "mouseup", "pointerdown", "pointerup", "touchstart"]) b.addEventListener(evt, guard);
      return b;
    };
    box.append(el("div", { class: "rs-tilejoin" },
      make("rs-tj-play", "Play now (added by RoSeraph)", `${svg("play")}<span>Play</span>`, () => RS.join(placeId)),
      make("rs-tj-small", "Join the smallest server", svg("minimize"), () => RS.quickJoin(placeId, "smallest"))));
  }

  document.addEventListener("mouseover", (e) => {
    if (!RS.settings.tileJoin) return;
    const a = e.target.closest?.("a[href]");
    if (!a || a.dataset.rsTj != null) return;
    const placeId = placeFromHref(a.getAttribute("href"));
    if (!placeId) {
      a.dataset.rsTj = "";
      return;
    }
    addTileButtons(a, placeId);
  }, { passive: true });

  function removeTileButtons() {
    for (const n of document.querySelectorAll(".rs-tilejoin")) n.remove();
    for (const a of document.querySelectorAll("a[data-rs-tj]")) delete a.dataset.rsTj;
  }

  // ------------------------------------------------------------------ your RAP in the top bar

  let rap = null;
  let rapLoading = false;
  let rapTried = false; // after one try, retry only every 10 minutes (private inventory, logged out, errors)

  async function refreshRap(force = false) {
    if (!RS.settings.navRap || !RS.myId() || rapLoading) return;
    rapLoading = true;
    rapTried = true;
    try {
      rap = await RS.myRap(force);
    } catch { /* keep the last value */ }
    rapLoading = false;
    applyRap();
  }
  RS.refreshRap = refreshRap;

  function applyRap() {
    let node = document.getElementById("rs-nav-rap");
    const amount = document.getElementById("nav-robux-amount");
    if (!RS.settings.navRap || !rap || !rap.count || !amount) {
      node?.remove();
      return;
    }
    if (!node || node.previousElementSibling !== amount) {
      node?.remove();
      node = el("span", { id: "rs-nav-rap", class: "text-header" });
      amount.after(node);
    }
    const text = `RAP ${RS.short(rap.rap)}`;
    if (node.textContent !== text) node.textContent = text;
    node.title = `Your limiteds: ${rap.count}${rap.capped ? "+" : ""} items, R$ ${RS.fmt(rap.rap)} total RAP (RoSeraph)`;
  }

  // ------------------------------------------------------------------ RAP on inventory / collection items

  let invUser = null;
  let invMap = null;

  function syncInventoryUser() {
    const page = RS.page();
    const uid = RS.settings.inventoryRap && page.type === "user" ? page.id : null;
    if (uid === invUser) return;
    invUser = uid;
    invMap = null;
    for (const n of document.querySelectorAll(".rs-inv-rap")) n.remove();
    for (const a of document.querySelectorAll("a[data-rs-rap]")) delete a.dataset.rsRap;
    if (!uid) return;
    RS.collectibles(uid).then((c) => {
      if (invUser !== uid || !c) return;
      const map = new Map();
      for (const x of c.items) {
        const k = String(x.assetId);
        const cur = map.get(k);
        map.set(k, { rap: x.recentAveragePrice || 0, copies: (cur?.copies || 0) + 1 });
      }
      invMap = map;
      applyInventoryRap();
    }).catch(() => {});
  }

  function applyInventoryRap() {
    if (!invMap) return;
    for (const a of document.querySelectorAll('a[href*="/catalog/"]:not([data-rs-rap])')) {
      a.dataset.rsRap = "1";
      const m = a.getAttribute("href").match(/\/catalog\/(\d+)/);
      const it = m && invMap.get(m[1]);
      if (!it || !it.rap) continue;
      const card = a.closest(".item-card-container, .list-item, .item-card, li") || a;
      if (card.querySelector(".rs-inv-rap")) continue;
      card.append(el("span", { class: "rs-inv-rap text-robux", title: "Recent average price (RoSeraph)", text: `RAP R$ ${RS.fmt(it.rap)}${it.copies > 1 ? ` · ×${it.copies}` : ""}` }));
    }
  }

  // ------------------------------------------------------------------ dollar value on Robux prices

  const best = RS.PACKS[RS.PACKS.length - 1][1] / RS.PACKS[RS.PACKS.length - 1][0];
  const worst = RS.PACKS[0][1] / RS.PACKS[0][0];

  function applyUsd() {
    if (!RS.settings.robuxUsd) return;
    for (const n of document.querySelectorAll('[class*="text-robux"]')) {
      if (n.id === "nav-robux-amount" || n.classList.contains("rs-inv-rap")) continue;
      const text = n.textContent.trim();
      if (n.dataset.rsUsd === text) continue;
      if (n.title && n.dataset.rsUsd == null) {
        n.dataset.rsUsd = text; // Roblox already put its own tooltip here
        continue;
      }
      n.dataset.rsUsd = text;
      const r = /^(R\$\s*)?[\d,]+$/.test(text) ? Number(text.replace(/\D/g, "")) : NaN;
      n.title = r > 0 ? `R$ ${RS.fmt(r)} ≈ ${RS.usd(r * best)}–${RS.usd(r * worst)} to buy · ${RS.usd(r * RS.DEVEX)} DevEx (RoSeraph)` : "";
    }
  }

  function clearUsd() {
    for (const n of document.querySelectorAll("[data-rs-usd]")) {
      if (n.title.endsWith("(RoSeraph)")) n.title = "";
      delete n.dataset.rsUsd;
    }
  }

  // ------------------------------------------------------------------ "/" focuses Roblox's search

  document.addEventListener("keydown", (e) => {
    if (!RS.settings.slashSearch || e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.composedPath()[0];
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const input = document.querySelector('#navbar-search-input, input[type="search"], input[placeholder="Search"]');
    if (!input) return;
    e.preventDefault();
    input.focus();
    input.select?.();
  });

  // ------------------------------------------------------------------ keep everything applied

  let had = {};
  setInterval(() => {
    const s = RS.settings;
    if (had.tileJoin && !s.tileJoin) removeTileButtons();
    if (had.robuxUsd && !s.robuxUsd) clearUsd();
    had = { tileJoin: s.tileJoin, robuxUsd: s.robuxUsd };
    syncInventoryUser();
    applyInventoryRap();
    applyUsd();
    if (s.navRap && !rapTried && RS.myId()) refreshRap();
    applyRap();
  }, 1500);
  setInterval(() => refreshRap(), 600000);
})();
