// RoSeraph UI: styles, icons, components, the side panel, and widgets placed inside Roblox's pages.
// Every RoSeraph surface lives in a Shadow DOM, so Roblox's CSS can't break it and ours can't break Roblox.
(() => {
  "use strict";
  const { el } = RS;

  // ------------------------------------------------------------------ icons (Lucide-style, stroke = currentColor)

  RS.ICONS = {
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.48 12.89 17 22l-5-3-5 3 1.52-9.11"/>',
    server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
    chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    gem: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  };

  RS.icon = (name, cls = "ic") =>
    el("span", { class: cls, "aria-hidden": "true", html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${RS.ICONS[name] || ""}</svg>` });

  // ------------------------------------------------------------------ styles

  RS.CSS = `
  :host { all: initial; }
  :host(.rs-inline-host) { display: block; clear: both; margin: 14px 0; }
  :host(.rs-inline-host.tight) { margin: 10px 0 4px; }
  * { box-sizing: border-box; font-family: "Builder Sans", "Segoe UI", system-ui, sans-serif; }
  .root {
    --bg0: #0b0a1a; --bg1: #110f29; --bg2: #181535; --card: rgba(24, 21, 54, .78);
    --line: #2a2754; --line2: #3a3670; --text: #efeefc; --muted: #9d98c6; --lav: #b9b0ff;
    --acc: #8b7cf6; --acc2: #6d5ef0; --good: #4ade80; --warn: #fbbf24; --bad: #ff8fa3; --blue: #60a5fa;
    color: var(--text); font-size: 13px; line-height: 1.4;
  }
  a { color: inherit; text-decoration: none; }
  .ic { display: inline-flex; width: 15px; height: 15px; flex: none; }
  .ic svg { width: 100%; height: 100%; }

  /* ---------- buttons ---------- */
  button { font: inherit; cursor: pointer; }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 9px;
    padding: 8px 13px; font-size: 12.5px; font-weight: 700; color: #fff; white-space: nowrap;
    background: linear-gradient(135deg, var(--acc2), var(--acc)); box-shadow: 0 2px 10px rgba(109,94,240,.25); transition: transform .12s, box-shadow .15s, filter .15s; }
  .btn:hover { filter: brightness(1.12); box-shadow: 0 0 16px rgba(139,124,246,.5); }
  .btn:active { transform: translateY(1px); }
  .btn.sm { padding: 5px 10px; font-size: 11.5px; border-radius: 8px; }
  .btn.ghost { background: rgba(255,255,255,.03); color: var(--text); border: 1px solid var(--line2); box-shadow: none; }
  .btn.ghost:hover { background: rgba(139,124,246,.12); border-color: var(--acc); }
  .btn.ghost.on { color: var(--lav); border-color: var(--acc); background: rgba(139,124,246,.15); }
  .btn.green { background: linear-gradient(135deg, #16a34a, #22c55e); box-shadow: 0 2px 10px rgba(34,197,94,.25); }
  .icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 9px;
    background: rgba(255,255,255,.03); border: 1px solid var(--line2); color: var(--text); flex: none; transition: background .15s, border-color .15s, color .15s; }
  .icon-btn:hover { background: rgba(139,124,246,.15); border-color: var(--acc); color: var(--lav); }
  .icon-btn.xs { width: 24px; height: 24px; border-radius: 7px; }
  .icon-btn.xs .ic { width: 12px; height: 12px; }
  .icon-btn.starred { color: #ffd76a; border-color: rgba(255,215,106,.5); }
  .icon-btn.starred svg { fill: currentColor; }

  /* ---------- layout bits ---------- */
  .row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .row.tight { gap: 4px; flex-wrap: nowrap; }
  .spread { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .muted { color: var(--muted); font-size: 12px; }
  .note { font-size: 12px; color: var(--muted); background: rgba(139,124,246,.08); border: 1px dashed var(--line2); border-radius: 9px; padding: 7px 10px; }
  .error { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--bad); font-size: 12px;
    background: rgba(255,143,163,.07); border: 1px solid rgba(255,143,163,.25); border-radius: 10px; padding: 8px 10px; }
  .empty { color: var(--muted); font-size: 12px; text-align: center; padding: 14px 6px; }
  .group-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 1.4px; color: var(--lav); margin: 6px 2px 0; }
  h4 { margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1.4px; color: var(--lav); }

  /* ---------- cards ---------- */
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; overflow: hidden;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.03); animation: rise .25s ease both; }
  .card-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; cursor: pointer; user-select: none; color: var(--lav); }
  .card-head h3 { flex: 1; margin: 0; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; }
  .card-extra { display: flex; gap: 4px; }
  .chev { transition: transform .2s; color: var(--muted); }
  .card.collapsed .chev { transform: rotate(-90deg); }
  .card.collapsed .card-body { display: none; }
  .card-body { padding: 0 12px 12px; display: flex; flex-direction: column; gap: 10px; }
  @keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

  /* inline (on-page) cards get a glowing gradient frame */
  .inline-card { position: relative; border-radius: 16px; padding: 1px;
    background: linear-gradient(135deg, rgba(196,181,253,.55), rgba(109,94,240,.25) 40%, rgba(96,165,250,.25)); box-shadow: 0 8px 28px rgba(11,10,26,.25); }
  .inline-card > .card { border: 0; border-radius: 15px; background:
    radial-gradient(120% 140% at 100% 0%, rgba(66,48,150,.55), transparent 55%), radial-gradient(100% 120% at 0% 100%, rgba(30,50,120,.45), transparent 60%), #0e0c22; }
  .card-body.qb { padding: 11px 13px; gap: 9px; }
  .qb-label { font-size: 11px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase; color: var(--muted); margin: 0 2px 0 4px; }
  .brandtag { display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; font-weight: 800; letter-spacing: 2px; color: var(--lav); }
  .brandtag img { width: 18px; height: 18px; border-radius: 50%; box-shadow: 0 0 10px rgba(196,181,253,.5); }

  /* ---------- skeleton ---------- */
  .sk-wrap { display: flex; flex-direction: column; gap: 8px; padding: 2px 0; }
  .sk { height: 11px; border-radius: 6px; background: linear-gradient(90deg, #1d1a40 25%, #2c2864 37%, #1d1a40 63%); background-size: 400% 100%; animation: shimmer 1.3s ease infinite; }
  @keyframes shimmer { from { background-position: 100% 50%; } to { background-position: 0 50%; } }

  /* ---------- data ---------- */
  .kv { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; margin: 0; align-items: center; }
  dt { color: var(--muted); font-size: 12px; }
  dd { margin: 0; display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
  dd span { overflow-wrap: anywhere; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; }
  .tile { background: rgba(8,7,22,.55); border: 1px solid var(--line); border-radius: 11px; padding: 8px 10px; min-width: 0; }
  .tile b { display: block; font-size: 15px; font-weight: 800; line-height: 1.2; overflow-wrap: anywhere; }
  .tile span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: .8px; color: var(--muted); margin-top: 1px; }
  .tile small { display: block; font-size: 10.5px; color: var(--lav); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tile.good b { color: var(--good); } .tile.bad b { color: var(--bad); } .tile.warn b { color: var(--warn); }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .chip { display: inline-flex; align-items: center; gap: 5px; background: rgba(139,124,246,.1); border: 1px solid var(--line2); border-radius: 999px; padding: 3px 9px; font-size: 11.5px; color: var(--text); white-space: nowrap; }
  button.chip:hover { border-color: var(--acc); color: var(--lav); }
  .chip .ic { width: 12px; height: 12px; color: var(--lav); }
  .pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 600;
    background: rgba(255,255,255,.04); border: 1px solid var(--line2); color: var(--muted); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pill .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; box-shadow: 0 0 8px currentColor; flex: none; }
  .pill.ingame { color: var(--good); border-color: rgba(74,222,128,.35); background: rgba(74,222,128,.08); }
  .pill.online { color: var(--blue); border-color: rgba(96,165,250,.35); background: rgba(96,165,250,.08); }
  .pill.studio { color: var(--warn); border-color: rgba(251,191,36,.35); background: rgba(251,191,36,.08); }
  .pill.bad { color: var(--bad); border-color: rgba(255,143,163,.35); }
  .meter { height: 5px; background: #24214c; border-radius: 3px; overflow: hidden; }
  .meter i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, var(--acc), #e0dbff); }
  .meter.thin { height: 3px; margin-top: 5px; }

  /* ---------- hero ---------- */
  .hero { display: flex; align-items: center; gap: 12px; }
  .hero-img { width: 62px; height: 62px; border-radius: 14px; background: #1d1a40; object-fit: cover; flex: none; box-shadow: 0 0 18px rgba(139,124,246,.3); }
  .hero-img.round { border-radius: 50%; }
  .hero-main { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .hero h2 { margin: 0; font-size: 16.5px; font-weight: 800; line-height: 1.2; overflow-wrap: anywhere; }
  .sub { color: var(--muted); font-size: 12px; }

  /* ---------- lists & grids ---------- */
  .list { display: flex; flex-direction: column; gap: 5px; }
  .li { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 11px; background: rgba(8,7,22,.45); border: 1px solid transparent; transition: border-color .15s, background .15s; }
  .li:hover { border-color: var(--line2); background: rgba(139,124,246,.07); }
  .th { width: 36px; height: 36px; border-radius: 10px; background: #1d1a40; object-fit: cover; flex: none; }
  .th.round { border-radius: 50%; }
  .li .main { flex: 1; min-width: 0; }
  .li .t { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .li .s { font-size: 11.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .av { position: relative; flex: none; display: inline-flex; }
  .av::after { content: ""; position: absolute; right: -1px; bottom: -1px; width: 11px; height: 11px; border-radius: 50%; border: 2px solid #12102b; background: #4b4870; }
  .av.ingame::after { background: var(--good); } .av.online::after { background: var(--blue); } .av.studio::after { background: var(--warn); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; }
  .gi { display: flex; flex-direction: column; gap: 4px; background: rgba(8,7,22,.45); border: 1px solid transparent; border-radius: 11px; padding: 6px; font-size: 11px; transition: border-color .15s; min-width: 0; }
  .gi:hover { border-color: var(--line2); }
  .gi img { width: 100%; aspect-ratio: 1; border-radius: 8px; background: #1d1a40; object-fit: cover; }
  .gi .n { font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.25; min-height: 2.5em; }
  .gi .p { color: var(--lav); font-weight: 700; }
  .gi.owned .p { color: var(--good); }
  .gi.off img { opacity: .55; filter: grayscale(.6); }
  .gi.off .p { color: var(--muted); font-weight: 600; }
  .gi .k { color: var(--muted); font-size: 10px; }
  .shop-tools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
  .shop-tools .input { flex: 1 1 160px; max-width: 260px; }
  .hscroll { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: thin; scrollbar-color: #3a3670 transparent; }
  .hscroll .gi { width: 112px; flex: none; }
  .gi .play { margin-top: 2px; }

  /* ---------- servers ---------- */
  .srv { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 11px; background: rgba(8,7,22,.5); border: 1px solid var(--line); }
  .srv:hover { border-color: var(--line2); }
  .srv-top { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .srv-top b { font-size: 13.5px; }
  .srv-where { font-size: 11.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ping { font-size: 11.5px; font-weight: 700; }
  .ping.good { color: var(--good); } .ping.warn { color: var(--warn); } .ping.bad { color: var(--bad); }
  .faces { display: flex; align-items: center; margin-top: 6px; min-height: 22px; }
  .faces img { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #12102b; background: #2a2754; margin-left: -6px; }
  .faces img:first-child { margin-left: 0; }
  .faces .more { font-size: 11px; color: var(--muted); margin-left: 6px; }
  .srv-act { display: flex; align-items: center; gap: 5px; }
  .srv-list { display: flex; flex-direction: column; gap: 6px; }
  .srv-list.cols { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }

  /* ---------- inputs ---------- */
  .seg { display: inline-flex; background: #0b0a1d; border: 1px solid var(--line); border-radius: 10px; padding: 2px; gap: 2px; flex-wrap: wrap; }
  .seg button { background: transparent; border: 0; color: var(--muted); padding: 5px 10px; border-radius: 8px; font-size: 11.5px; font-weight: 600; }
  .seg button:hover { color: var(--text); }
  .seg button.on { background: linear-gradient(135deg, var(--acc2), var(--acc)); color: #fff; }
  .input { display: flex; align-items: center; gap: 7px; background: #0b0a1d; border: 1px solid var(--line2); border-radius: 10px; padding: 0 10px; color: var(--muted); transition: border-color .15s, box-shadow .15s; flex: 1; min-width: 0; }
  .input:focus-within { border-color: var(--acc); box-shadow: 0 0 0 3px rgba(139,124,246,.18); color: var(--lav); }
  .input input { flex: 1; min-width: 0; background: transparent; border: 0; outline: none; color: var(--text); font: inherit; font-size: 12.5px; padding: 8px 0; }
  .input input::placeholder { color: #6f6a9c; }
  select { background: #0b0a1d; color: var(--text); border: 1px solid var(--line2); border-radius: 9px; padding: 5px 8px; font: inherit; font-size: 12px; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 7px 0; cursor: pointer; border-bottom: 1px solid rgba(42,39,84,.6); }
  .sw:last-child { border-bottom: 0; }
  .sw span { font-size: 12.5px; }
  .sw input { appearance: none; -webkit-appearance: none; width: 36px; height: 21px; border-radius: 999px; background: #2a2754; position: relative; cursor: pointer; transition: background .2s; flex: none; margin: 0; }
  .sw input::after { content: ""; position: absolute; top: 3px; left: 3px; width: 15px; height: 15px; border-radius: 50%; background: #cfcaf5; transition: transform .2s, background .2s; }
  .sw input:checked { background: linear-gradient(135deg, var(--acc2), var(--acc)); }
  .sw input:checked::after { transform: translateX(15px); background: #fff; }
  .calc-out { display: grid; grid-template-columns: 1fr auto; gap: 5px 10px; font-size: 12.5px; }
  .calc-out b { color: var(--lav); text-align: right; }

  /* ---------- chart ---------- */
  .spark { width: 100%; height: 86px; display: block; color: var(--chart, #c4b5fd); }

  /* ---------- floating button + panel ---------- */
  .fab { position: fixed; bottom: 20px; right: 20px; z-index: 2147483000; width: 56px; height: 56px; padding: 0; border-radius: 50%;
    border: 1px solid rgba(196,181,253,.45); background: #0c0b1d; cursor: pointer;
    box-shadow: 0 6px 22px rgba(0,0,0,.45), 0 0 18px rgba(139,124,246,.35); transition: transform .18s, box-shadow .18s; }
  .fab img { width: 100%; height: 100%; border-radius: 50%; display: block; }
  .fab::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; border: 1px solid rgba(196,181,253,.35); animation: halo 2.8s ease-out infinite; pointer-events: none; }
  @keyframes halo { 0% { transform: scale(.92); opacity: .9; } 100% { transform: scale(1.25); opacity: 0; } }
  .fab:hover { transform: scale(1.07) rotate(-4deg); box-shadow: 0 6px 22px rgba(0,0,0,.45), 0 0 28px rgba(196,181,253,.6); }
  .fab.active { box-shadow: 0 0 0 3px rgba(139,124,246,.55), 0 0 30px rgba(196,181,253,.6); }
  .fab.hidden { display: none; }
  :host([data-side="left"]) .fab { right: auto; left: 20px; }

  .panel { position: fixed; top: 70px; bottom: 88px; right: 20px; width: 392px; z-index: 2147483000; display: flex; flex-direction: column; overflow: hidden;
    border-radius: 18px; border: 1px solid #2f2b60;
    background: radial-gradient(120% 60% at 100% 0%, rgba(60,44,140,.55), transparent 60%), radial-gradient(90% 50% at 0% 100%, rgba(24,40,110,.5), transparent 60%), linear-gradient(170deg, #0d0c20, #110f2b 60%, #171339);
    box-shadow: 0 18px 50px rgba(0,0,0,.6), 0 0 36px rgba(139,124,246,.2);
    opacity: 0; transform: translateX(18px) scale(.98); pointer-events: none; visibility: hidden;
    transition: opacity .2s ease, transform .22s cubic-bezier(.2,.8,.2,1), visibility 0s linear .22s; }
  .panel.open { opacity: 1; transform: none; pointer-events: auto; visibility: visible; transition: opacity .2s ease, transform .22s cubic-bezier(.2,.8,.2,1); }
  :host([data-side="left"]) .panel { right: auto; left: 20px; transform: translateX(-18px) scale(.98); }
  :host([data-side="left"]) .panel.open { transform: none; }
  :host([data-width="compact"]) .panel { width: 340px; }
  :host([data-width="wide"]) .panel { width: 468px; }
  :host(.noanim) *, :host(.noanim) *::after { animation: none !important; transition: none !important; }

  header.top { position: relative; display: flex; align-items: center; gap: 10px; padding: 13px 14px 11px;
    background-image: radial-gradient(1.2px 1.2px at 22% 30%, #fff, transparent), radial-gradient(1px 1px at 63% 22%, #d9d4ff, transparent),
      radial-gradient(1.4px 1.4px at 82% 64%, #fff, transparent), radial-gradient(1px 1px at 44% 78%, #c4b5fd, transparent), radial-gradient(1px 1px at 93% 18%, #fff, transparent); }
  header.top .logo { width: 36px; height: 36px; border-radius: 50%; box-shadow: 0 0 16px rgba(196,181,253,.55); }
  .brand { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .brand b { font-size: 16px; letter-spacing: 3px; font-weight: 800; }
  .ctx { font-size: 10.5px; letter-spacing: 2.2px; text-transform: uppercase; color: var(--lav); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  nav.tabs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2px; padding: 0 8px; border-bottom: 1px solid #2a2754; }
  nav.tabs button { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 2px 9px; background: transparent; border: 0; color: var(--muted); font-size: 10.5px; font-weight: 700; letter-spacing: .4px; border-radius: 8px 8px 0 0; }
  nav.tabs button .ic { width: 17px; height: 17px; }
  nav.tabs button:hover { color: var(--text); background: rgba(139,124,246,.06); }
  nav.tabs button.on { color: var(--lav); }
  nav.tabs button.on::after { content: ""; position: absolute; left: 22%; right: 22%; bottom: -1px; height: 2px; border-radius: 2px; background: linear-gradient(90deg, var(--acc), #e0dbff); box-shadow: 0 0 10px var(--acc); }
  .view { flex: 1; overflow-y: auto; padding: 12px; scrollbar-width: thin; scrollbar-color: #3a3670 transparent; }
  .tab-content { display: flex; flex-direction: column; gap: 10px; }
  .foot { padding: 7px 14px; border-top: 1px solid #2a2754; font-size: 10.5px; color: var(--muted); display: flex; justify-content: space-between; }
  kbd { background: #1d1a40; border: 1px solid var(--line2); border-radius: 4px; padding: 0 4px; font: inherit; font-size: 10px; }

  .toast { position: fixed; bottom: 32px; right: 90px; z-index: 2147483001; display: flex; align-items: center; gap: 8px;
    background: #f3f1ff; color: #17143a; padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600;
    box-shadow: 0 6px 24px rgba(0,0,0,.35), 0 0 18px rgba(196,181,253,.5); opacity: 0; transform: translateY(8px); transition: opacity .2s, transform .2s; pointer-events: none; }
  .toast.show { opacity: 1; transform: none; }
  :host([data-side="left"]) .toast { right: auto; left: 90px; }

  /* ================= Roblox look: on-page widgets, the panel, the corner button ================= */
  .root.native {
    --text: #393b3d; --muted: #606162; --line: #e3e3e3; --line2: #c3c5c8; --soft: #f2f4f5; --acc: #335fff; --acc2: #335fff;
    --lav: #393b3d; --good: #00a650; --bad: #d63e3e; --warn: #e07b00; --blue: #335fff; --chart: #335fff; --surface: #ffffff;
  }
  :host([data-theme="dark"]) .root.native {
    --text: #f7f7f8; --muted: #bdbebe; --line: #393b3d; --line2: #5c5f63; --soft: rgba(255,255,255,.07); --lav: #f7f7f8;
    --good: #3fd17f; --bad: #ff6b6b; --warn: #ffb02e; --chart: #6b8bff; --surface: #232527;
  }
  .native .inline-card { padding: 0; background: none; box-shadow: none; border-radius: 0; }
  .native .inline-card > .card,
  .native .card { background: none; border: 0; border-radius: 0; box-shadow: none; animation: none; overflow: visible; }
  .native .card-head { padding: 0 0 10px; color: var(--text); }
  .native .card-head > .ic:not(.chev) { display: none; }
  .native .card-head h3 { font-size: 20px; font-weight: 700; text-transform: none; letter-spacing: 0; margin: 0 !important; }
  .native .card-body { padding: 0; }
  .native .brandtag { display: none; }
  .native h4, .native .group-label { color: var(--text); text-transform: none; letter-spacing: 0; font-size: 14px; font-weight: 700; }
  .native .btn { background: var(--acc); box-shadow: none; border-radius: 8px; font-weight: 600; }
  .native .btn:hover { filter: brightness(1.08); box-shadow: none; }
  .native .btn.green { background: var(--acc); }
  .native .btn.ghost { background: transparent; color: var(--text); border: 1px solid var(--line2); }
  .native .btn.ghost:hover { background: var(--soft); border-color: var(--line2); }
  .native .btn.ghost.on { color: var(--text); background: var(--soft); border-color: var(--text); }
  .native .icon-btn { background: transparent; border: 1px solid var(--line2); color: var(--text); }
  .native .icon-btn:hover { background: var(--soft); color: var(--text); border-color: var(--line2); }
  .native .icon-btn.starred { color: #f5b400; border-color: #f5b400; }
  .native .tile { background: none; border: 0; border-radius: 0; padding: 2px 0; }
  .native .tile span { order: -1; text-transform: none; letter-spacing: 0; font-size: 12px; }
  .native .tile { display: flex; flex-direction: column; }
  .native .tile b { font-size: 16px; font-weight: 700; }
  .native .tile small { color: var(--muted); }
  .native .tiles { grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 10px 16px; padding: 10px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .native .chip { background: var(--soft); border: 0; color: var(--text); font-weight: 600; }
  .native button.chip:hover { background: var(--line); color: var(--text); }
  .native .chip .ic { color: var(--muted); }
  .native .pill { background: var(--soft); border: 0; }
  .native .pill.ingame { color: var(--good); background: var(--soft); }
  .native .pill.online { color: var(--blue); background: var(--soft); }
  .native .pill.studio { color: var(--warn); background: var(--soft); }
  .native .pill .dot { box-shadow: none; }
  .native .seg { background: transparent; border: 1px solid var(--line2); border-radius: 8px; }
  .native .seg button { color: var(--muted); }
  .native .seg button.on { background: var(--soft); color: var(--text); font-weight: 700; }
  .native select { background: transparent; color: var(--text); border-color: var(--line2); }
  .native .srv { background: transparent; border: 1px solid var(--line); border-radius: 8px; }
  .native .srv:hover { border-color: var(--line2); background: var(--soft); }
  .native .faces img { border-color: transparent; background: var(--soft); }
  .native .li { background: transparent; border-radius: 8px; }
  .native .li:hover { background: var(--soft); border-color: transparent; }
  .native .th, .native .gi img, .native .hero-img { background: var(--soft); box-shadow: none; }
  .native .gi { background: transparent; padding: 4px; }
  .native .gi:hover { background: var(--soft); border-color: transparent; }
  .native .gi .p { color: var(--text); }
  .native .gi.owned .p { color: var(--good); }
  .native .gi.off .p { color: var(--muted); }
  .native .meter { background: var(--line); }
  .native .meter i { background: var(--acc); }
  .native .note { background: var(--soft); border: 0; color: var(--text); }
  .native .error { background: var(--soft); border: 0; }
  .native .sk { background: linear-gradient(90deg, var(--soft) 25%, var(--line) 37%, var(--soft) 63%); background-size: 400% 100%; }
  .native .chev { color: var(--muted); }
  .native .input { background: transparent; border: 1px solid var(--line2); border-radius: 8px; color: var(--muted); }
  .native .input:focus-within { border-color: var(--text); box-shadow: none; color: var(--text); }
  .native .input input::placeholder { color: var(--muted); }
  .native .sw { border-bottom-color: var(--line); }
  .native .sw input { background: var(--line2); }
  .native .sw input::after { background: #fff; }
  .native .sw input:checked { background: var(--acc); }
  .native .calc-out b { color: var(--text); }
  .native .av::after { border-color: var(--surface); background: var(--line2); }
  .native .av.ingame::after { background: var(--good); } .native .av.online::after { background: var(--blue); } .native .av.studio::after { background: var(--warn); }
  .native .hscroll, .native .view { scrollbar-color: var(--line2) transparent; }
  .native kbd { background: var(--soft); border-color: var(--line2); }

  /* one-colour dove (the logo's shape, painted in the text colour) */
  .dove { display: block; flex: none; background: currentColor; -webkit-mask: var(--dove) center / contain no-repeat; mask: var(--dove) center / contain no-repeat; }

  /* corner button: plain round Roblox-style button */
  .native .fab { display: grid; place-items: center; width: 48px; height: 48px; background: var(--surface); color: var(--text);
    border: 1px solid var(--line); box-shadow: 0 2px 10px rgba(0,0,0,.16); }
  .native .fab::after { display: none; }
  .native .fab:hover { transform: none; box-shadow: 0 4px 16px rgba(0,0,0,.24); }
  .native .fab.active { box-shadow: 0 0 0 2px var(--acc), 0 2px 10px rgba(0,0,0,.16); }
  .native .fab .dove { width: 28px; height: 28px; }

  /* panel: a plain Roblox-style sheet */
  .native .panel { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 8px 30px rgba(0,0,0,.2); }
  :host([data-theme="dark"]) .native .panel { box-shadow: 0 8px 30px rgba(0,0,0,.55); }
  .native header.top { background-image: none; border-bottom: 1px solid var(--line); padding: 11px 12px; }
  .native header.top .dove { width: 30px; height: 30px; }
  .native .brand b { font-size: 16px; letter-spacing: 0; font-weight: 700; }
  .native .ctx { color: var(--muted); letter-spacing: 0; text-transform: none; font-size: 12px; }
  .native nav.tabs { border-bottom-color: var(--line); padding: 0 6px; }
  .native nav.tabs button { border-radius: 0; }
  .native nav.tabs button:hover { color: var(--text); background: transparent; }
  .native nav.tabs button.on { color: var(--text); }
  .native nav.tabs button.on::after { left: 12%; right: 12%; height: 2px; background: var(--text); box-shadow: none; }
  .native .view { padding: 14px 14px 6px; }
  .native .panel .card { padding: 0 0 12px; border-bottom: 1px solid var(--line); }
  .native .panel .card:last-child { border-bottom: 0; }
  .native .panel .card-head h3 { font-size: 16px; }
  .native .panel .tiles { border-bottom: 0; }
  .native .foot { border-top-color: var(--line); }
  .native .toast { background: #393b3d; color: #fff; border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,.25); }

  [hidden] { display: none !important; }

  /* profile: slim chip row + tabbed Insights section */
  .strip { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .strip-l, .strip-r { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .native .strip .chip { padding: 5px 11px; font-size: 12.5px; border-radius: 999px; }
  .native .strip .chip .ic { width: 13px; height: 13px; }
  .native .strip .pill { padding: 5px 11px; font-size: 12.5px; }
  .card-head.static { cursor: default; flex-wrap: wrap; gap: 10px 14px; }
  .card-head.static h3 { flex: 0 0 auto; }
  .insights .seg { flex-wrap: wrap; }
  .native .insights .card-body > .card-body { gap: 10px; }

  /* streamer mode: your name is painted over (the highlight is only set while streamer mode is on) */
  ::highlight(rs-name) { color: transparent; text-shadow: 0 0 9px rgba(128,128,128,.95); }

  /* the small row of buttons under Roblox's Play button */
  .qrow { display: flex; flex-wrap: wrap; gap: 6px; }
  .qrow .btn { flex: 1 1 auto; }
  `;

  // ------------------------------------------------------------------ components

  RS.button = (label, onclick, { variant = "", icon, title, small } = {}) =>
    el("button", { class: `btn ${variant}${small ? " sm" : ""}`, title, onclick }, icon ? RS.icon(icon) : null, label ? el("span", { class: "lbl", text: label }) : null);

  RS.iconButton = (icon, title, onclick, extra = "") => el("button", { class: `icon-btn ${extra}`, title, "aria-label": title, onclick }, RS.icon(icon));

  RS.skeleton = (lines = 3) => el("div", { class: "sk-wrap" }, Array.from({ length: lines }, (_, i) => el("div", { class: "sk", style: `width:${[94, 72, 86, 58, 80][i % 5]}%` })));

  RS.empty = (text) => el("div", { class: "empty", text });

  RS.rows = (list) =>
    el(
      "dl",
      { class: "kv" },
      list.filter(Boolean).map(([label, value, copyValue]) => [
        el("dt", { text: label }),
        el("dd", {}, value instanceof Node ? value : el("span", { text: value ?? "—" }), copyValue != null ? RS.iconButton("copy", `Copy ${label}`, () => RS.copy(copyValue, `${label} copied`), "xs") : null),
      ])
    );

  // tiles: [label, value, sub?, tone?]
  RS.tiles = (list) =>
    el(
      "div",
      { class: "tiles" },
      list.filter(Boolean).map(([label, value, sub, tone]) => el("div", { class: `tile ${tone || ""}`, title: sub || null }, el("b", { text: value ?? "—" }), el("span", { text: label }), sub ? el("small", { text: sub }) : null))
    );

  RS.li = ({ img, title, sub, right, href, onclick, extra }) =>
    el(
      href ? "a" : "div",
      { class: "li", href, onclick },
      img || null,
      el("div", { class: "main" }, el("div", { class: "t", text: title }), sub ? el("div", { class: "s" }, sub) : null, extra || null),
      right || null
    );

  RS.seg = (options, value, onChange) => {
    const wrap = el("div", { class: "seg" });
    const draw = () =>
      wrap.replaceChildren(
        ...options.filter(Boolean).map(([v, label]) =>
          el("button", { class: v === value ? "on" : "", text: label, onclick: () => { value = v; draw(); onChange(v); } })
        )
      );
    draw();
    return wrap;
  };

  RS.input = ({ placeholder, icon = "search", onenter, oninput, value = "", type = "text" }) => {
    const input = el("input", { placeholder, value, type, spellcheck: "false" });
    // Keep keystrokes inside RoSeraph so Roblox's page shortcuts don't fire while typing.
    for (const evt of ["keydown", "keyup", "keypress"]) input.addEventListener(evt, (e) => e.stopPropagation());
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && onenter) onenter(input.value.trim()); });
    if (oninput) input.addEventListener("input", () => oninput(input.value));
    const wrap = el("label", { class: "input" }, RS.icon(icon), input);
    wrap.input = input;
    return wrap;
  };

  RS.PRESENCE = [["Offline", "off"], ["Online", "online"], ["In game", "ingame"], ["In Studio", "studio"], ["Offline", "off"]];
  RS.pill = (type, text) => {
    const [label, cls] = RS.PRESENCE[type] || RS.PRESENCE[0];
    return el("span", { class: `pill ${cls}`, title: text || label }, el("i", { class: "dot" }), text || label);
  };

  RS.sparkline = (points) => {
    const NS = "http://www.w3.org/2000/svg";
    const W = 340, H = 86, P = 4;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "spark");
    if (points.length < 2) return svg;
    const xs = points.map((p) => p.t), ys = points.map((p) => p.v);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const X = (t) => P + (x1 === x0 ? 0.5 : (t - x0) / (x1 - x0)) * (W - 2 * P);
    const Y = (v) => H - P - (y1 === y0 ? 0.5 : (v - y0) / (y1 - y0)) * (H - 2 * P);
    const line = points.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
    const gid = `rsg${Math.random().toString(36).slice(2, 8)}`;
    // Only numbers go into this markup.
    svg.innerHTML = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>` +
      `<path d="${line}L${X(x1).toFixed(1)},${H}L${X(x0).toFixed(1)},${H}Z" fill="url(#${gid})"/>` +
      `<path d="${line}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
    return svg;
  };

  // A collapsible card whose body is filled by an async loader(body, ctx).
  // Collapsed cards don't load until opened, which keeps Roblox's rate limits happy.
  RS.card = (id, title, loader, opts = {}) => {
    const body = el("div", { class: "card-body" });
    // Loaders pass optional parts as null; skip them instead of printing "null".
    const clean = (kids) => kids.flat(Infinity).filter((k) => k != null && k !== false);
    const nativeReplace = body.replaceChildren.bind(body);
    const nativeAppend = body.append.bind(body);
    body.replaceChildren = (...kids) => nativeReplace(...clean(kids));
    body.append = (...kids) => nativeAppend(...clean(kids));
    const extra = el("div", { class: "card-extra" });
    const titleNode = el("h3", { text: title });
    const head = el("div", { class: "card-head" }, opts.icon ? RS.icon(opts.icon) : null, titleNode, extra, RS.icon("chevron", "ic chev"));
    const card = el("section", { class: "card" }, head, body);
    const stored = RS.collapsed[id];
    if (stored ?? opts.startCollapsed) card.classList.add("collapsed");
    let loaded = false;

    const ctx = { body, extra, card, reload: () => run(), setTitle: (t) => (titleNode.textContent = t) };
    async function run() {
      loaded = true;
      extra.replaceChildren();
      body.replaceChildren(RS.skeleton(opts.skeleton ?? 3));
      try {
        await loader(body, ctx);
      } catch (err) {
        body.replaceChildren(el("div", { class: "error" }, el("span", { text: err?.message || String(err) }), RS.button("Retry", run, { variant: "ghost", small: true, icon: "refresh" })));
      }
    }
    head.addEventListener("click", (e) => {
      if (e.target.closest(".card-extra")) return;
      const collapsed = card.classList.toggle("collapsed");
      RS.collapsed[id] = collapsed;
      RS.local.set("rs_collapsed", RS.collapsed);
      if (!collapsed && !loaded) run();
    });
    if (card.classList.contains("collapsed")) return card;
    if (opts.lazy) {
      // Load only once the card is actually visible (e.g. a Roblox tab that isn't open yet).
      body.replaceChildren(RS.skeleton(opts.skeleton ?? 3));
      const io = new IntersectionObserver((entries) => {
        if (entries.some((en) => en.isIntersecting) && !loaded) {
          io.disconnect();
          run();
        }
      });
      io.observe(card);
    } else {
      run();
    }
    return card;
  };

  // ------------------------------------------------------------------ the panel

  const LOGO = chrome.runtime.getURL("icons/logo.png");
  RS.LOGO = LOGO;
  // The dove from the logo as a one-colour shape, so it takes the Roblox text colour.
  RS.dove = () => el("span", { class: "dove", "aria-hidden": "true", style: `--dove: url("${chrome.runtime.getURL("icons/dove-mask.png")}")` });
  const host = el("div", { id: "roseraph-root" });
  const shadow = host.attachShadow({ mode: "open" });
  const fab = el("button", { class: "fab", title: "RoSeraph (Alt+A)", "aria-label": "Open RoSeraph", onclick: () => RS.toggle() }, RS.dove());
  const tabsNav = el("nav", { class: "tabs" });
  const view = el("div", { class: "view" });
  const ctxLabel = el("span", { class: "ctx" });
  const panel = el(
    "aside",
    { class: "panel", role: "dialog", "aria-label": "RoSeraph" },
    el(
      "header",
      { class: "top" },
      RS.dove(),
      el("div", { class: "brand" }, el("b", { text: "RoSeraph" }), ctxLabel),
      RS.iconButton("refresh", "Refresh", () => RS.render(true)),
      RS.iconButton("x", "Close (Esc)", () => RS.toggle(false))
    ),
    tabsNav,
    view,
    el("div", { class: "foot" }, el("span", {}, el("kbd", { text: "Alt" }), " + ", el("kbd", { text: "A" }), " to toggle"), el("span", { text: `v${RS.version}` }))
  );
  const toastNode = el("div", { class: "toast", role: "status" });
  shadow.append(el("style", { text: RS.CSS }), el("div", { class: "root native" }, fab, panel, toastNode));
  document.documentElement.append(host);

  let toastTimer = null;
  RS.toast = (text) => {
    toastNode.textContent = text;
    toastNode.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastNode.classList.remove("show"), 2000);
  };

  RS.currentTab = "page";
  let renderedKey = null;
  RS.registerTab = (tab) => {
    RS.tabs.push(tab);
    RS.tabs.sort((a, b) => a.order - b.order);
  };

  function drawTabs() {
    tabsNav.replaceChildren(
      ...RS.tabs.map((t) => el("button", { class: t.id === RS.currentTab ? "on" : "", title: t.label, onclick: () => RS.showTab(t.id) }, RS.icon(t.icon), el("span", { text: t.label })))
    );
  }

  RS.showTab = (id) => {
    RS.currentTab = id;
    RS.render(true);
  };

  RS.render = (force = false) => {
    const key = `${RS.currentTab}|${location.href}`;
    if (!force && key === renderedKey) return;
    renderedKey = key;
    drawTabs();
    const page = RS.page();
    ctxLabel.textContent = page.label;
    const tab = RS.tabs.find((t) => t.id === RS.currentTab) || RS.tabs[0];
    const content = el("div", { class: "tab-content" });
    view.replaceChildren(content);
    view.scrollTop = 0;
    try {
      const out = tab.render(page);
      content.append(...[out].flat(Infinity).filter(Boolean));
    } catch (err) {
      content.append(el("div", { class: "error", text: err.message }));
    }
  };

  RS.isOpen = () => panel.classList.contains("open");
  RS.toggle = (force) => {
    const open = force ?? !RS.isOpen();
    if (open) RS.render(false);
    panel.classList.toggle("open", open);
    fab.classList.toggle("active", open);
  };

  RS.applyLayout = () => {
    const s = RS.settings;
    host.dataset.side = s.panelSide;
    host.dataset.width = s.panelWidth;
    host.classList.toggle("noanim", !s.animations);
    for (const h of document.querySelectorAll(".rs-inline-host")) h.classList.toggle("noanim", !s.animations);
    fab.classList.toggle("hidden", !s.showButton);
    if (!s.showButton && RS.isOpen()) RS.toggle(false);
  };

  // ------------------------------------------------------------------ widgets inside Roblox's pages
  //
  // RS.inline(id, { find, where, build, native, tight })
  //   find:  CSS selector or function returning the anchor element on Roblox's page
  //   where: insertAdjacentElement position ("beforebegin" | "afterbegin" | "beforeend" | "afterend")
  //   build: (container) => void for shadow widgets, or () => Element when native: true
  // Roblox re-renders parts of its pages, so a watcher puts widgets back if they get removed.

  const mounts = new Map();
  let checkTimer = null;

  // Roblox has a light and a dark theme; on-page widgets follow it.
  RS.robloxTheme = () => {
    const b = document.body;
    if (b?.classList.contains("dark-theme")) return "dark";
    if (b?.classList.contains("light-theme")) return "light";
    const m = getComputedStyle(b || document.documentElement).backgroundColor.match(/[\d.]+/g);
    if (!m) return "light";
    const [r, g, bl, a = 1] = m.map(Number);
    if (a === 0) return "light";
    return 0.299 * r + 0.587 * g + 0.114 * bl < 128 ? "dark" : "light";
  };
  setInterval(() => {
    const theme = RS.robloxTheme();
    for (const h of [host, ...document.querySelectorAll(".rs-inline-host")]) if (h.dataset.theme !== theme) h.dataset.theme = theme;
  }, 3000);
  host.dataset.theme = RS.robloxTheme();

  function makeShadowHost(id, tight) {
    const h = el("div", { class: `rs-inline-host${tight ? " tight" : ""}${RS.settings.animations ? "" : " noanim"}`, "data-rs": id, "data-theme": RS.robloxTheme() });
    const root = h.attachShadow({ mode: "open" });
    const container = el("div", { class: "root native" });
    root.append(el("style", { text: RS.CSS }), container);
    return { host: h, container };
  }

  function check() {
    checkTimer = null;
    for (const [id, m] of mounts) {
      if (m.host?.isConnected) continue;
      let anchor = null;
      try {
        anchor = typeof m.find === "function" ? m.find() : document.querySelector(m.find);
      } catch { /* bad selector */ }
      if (!anchor) continue;
      if (!m.host) {
        try {
          if (m.native) {
            m.host = m.build();
            m.host?.setAttribute("data-rs", id);
          } else {
            const { host: h, container } = makeShadowHost(id, m.tight);
            m.host = h;
            m.build(container);
          }
        } catch (err) {
          console.warn(`[RoSeraph] couldn't build ${id}`, err);
          mounts.delete(id);
          continue;
        }
      }
      if (m.host) anchor.insertAdjacentElement(m.where || "afterend", m.host);
    }
  }

  RS.scheduleInlineCheck = () => {
    if (!mounts.size || checkTimer) return;
    checkTimer = setTimeout(check, 200);
  };

  RS.inline = (id, spec) => {
    mounts.set(id, { ...spec, host: null });
    RS.scheduleInlineCheck();
  };

  RS.clearInline = () => {
    for (const m of mounts.values()) m.host?.remove();
    mounts.clear();
  };

  new MutationObserver(() => RS.scheduleInlineCheck()).observe(document.documentElement, { childList: true, subtree: true });

  // An on-page card: glowing frame + RoSeraph tag + the same card component the panel uses.
  RS.inlineCard = (container, id, title, loader, opts = {}) => {
    const card = RS.card(`inline-${id}`, title, loader, opts);
    const tag = el("span", { class: "brandtag" }, el("img", { src: LOGO, alt: "" }), "ROSERAPH");
    card.querySelector(".card-head").prepend(tag);
    card.querySelector(".card-head h3").style.marginLeft = "4px";
    container.append(el("div", { class: "inline-card" }, card));
    return card;
  };
})();
