// RoSeraph: search preview. While you type in Roblox's search bar, a card under Roblox's suggestions shows
// the player with that exact username (past usernames count too, so an old name finds their account now)
// and the experience that best matches, with Join / Play buttons.
//
// It's its own floating panel lined up under Roblox's dropdown, not part of it: Roblox re-renders the dropdown
// on every keystroke, and this way neither side can break the other.
(() => {
  "use strict";
  const { el } = RS;

  const WAIT = 300; // ms after the last keystroke before looking anything up

  const CSS = `
    :host { all: initial; }
    .sp { position: fixed; z-index: 2147483000; background: var(--surface); color: var(--text); border-radius: 10px;
      box-shadow: 0 12px 36px rgba(0,0,0,.35); border: 1px solid var(--line); padding: 6px; display: none; font-size: 14px; }
    .sp.on { display: block; }
    .sp-sec { display: flex; align-items: center; gap: 6px; padding: 6px 10px 2px; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
    .sp-sec img { width: 12px; height: 12px; }
    .sp-card { display: flex; align-items: center; gap: 12px; padding: 8px 10px; border-radius: 8px; color: inherit; text-decoration: none; }
    .sp-card:hover { background: var(--soft); }
    .sp-card .pic { width: 56px; height: 56px; flex: none; border-radius: 10px; background: var(--soft); object-fit: cover; }
    .sp-card .pic.round { border-radius: 50%; }
    .sp-card .main { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
    .sp-card .t { font-weight: 700; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sp-card .t .ver { color: #3b82f6; margin-left: 4px; }
    .sp-card .s { color: var(--muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sp-card .s b { color: var(--text); font-weight: 600; }
    .sp-card .m { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 12px; color: var(--muted); }
    .sp-card .m b { color: var(--text); font-weight: 700; }
    .sp-card .acts { display: flex; gap: 6px; flex: none; }
    .sp-load { display: flex; align-items: center; gap: 12px; padding: 8px 10px; }
    .sp-load i { display: block; background: var(--soft); border-radius: 8px; animation: sp-pulse 1.2s ease-in-out infinite; }
    @keyframes sp-pulse { 50% { opacity: .5; } }
    @media (prefers-reduced-motion: reduce) { .sp-load i { animation: none; } }
  `;

  const sessionId = crypto.randomUUID();
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const cache = new Map(); // query -> Promise<{ user, game }>
  const isUsername = (q) => /^[A-Za-z0-9_]{3,20}$/.test(q);

  // ------------------------------------------------------------------ lookups

  async function findUser(q) {
    if (!isUsername(q)) return null;
    // Exact username; Roblox also matches past usernames here and returns the account as it is now.
    const d = await RS.postJson("https://users.roblox.com/v1/usernames/users", { usernames: [q], excludeBannedUsers: true });
    const u = d.data?.[0];
    if (!u?.id) return null;
    const id = String(u.id);
    const [info, friends, followers, pres, heads] = await Promise.all([
      RS.getJson(`https://users.roblox.com/v1/users/${id}`, { tries: 1 }).catch(() => null),
      RS.getJson(`https://friends.roblox.com/v1/users/${id}/friends/count`, { tries: 1 }).catch(() => null),
      RS.getJson(`https://friends.roblox.com/v1/users/${id}/followers/count`, { tries: 1 }).catch(() => null),
      RS.myId() ? RS.presence([id]).then((m) => m.get(id)).catch(() => null) : Promise.resolve(null),
      RS.thumbs("user", [id], "150x150"),
    ]);
    return {
      id,
      name: u.name,
      displayName: u.displayName || u.name,
      verified: !!u.hasVerifiedBadge,
      oldName: u.requestedUsername && u.requestedUsername.toLowerCase() !== String(u.name).toLowerCase() ? u.requestedUsername : null,
      created: info?.created,
      friends: friends?.count,
      followers: followers?.count,
      pres,
      head: heads.get(id) || null,
    };
  }

  async function findGame(q) {
    const nq = norm(q);
    if (nq.length < 2) return null;
    const d = await RS.getJson(`https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(q)}&sessionId=${sessionId}&pageType=all`, { tries: 1 });
    const games = (d.searchResults || []).filter((g) => g.contentGroupType === "Game").flatMap((g) => g.contents || []).filter((c) => c.rootPlaceId && !c.isSponsored);
    // Roblox flags a strong match with `emphasis`; otherwise only show a game whose name actually contains the search
    // and that people are actually playing, so a username search doesn't drag in some random empty game.
    const hit = games.find((c) => c.emphasis) ||
      (nq.length >= 3 ? games.slice(0, 5).find((c) => norm(c.name).includes(nq) && (c.playerCount || 0) >= 25) : null);
    if (!hit) return null;
    const icons = await RS.thumbs("game", [hit.universeId]);
    const votes = (hit.totalUpVotes || 0) + (hit.totalDownVotes || 0);
    return {
      universeId: hit.universeId,
      placeId: String(hit.rootPlaceId),
      name: hit.name,
      creator: hit.creatorName,
      creatorVerified: !!hit.creatorHasVerifiedBadge,
      playing: hit.playerCount,
      liked: votes ? hit.totalUpVotes / votes : null,
      href: /^\/games\/\d+/.test(hit.canonicalUrlPath || "") ? hit.canonicalUrlPath : `/games/${hit.rootPlaceId}`,
      icon: icons.get(String(hit.universeId)) || null,
    };
  }

  const lookup = (q) => {
    const key = q.toLowerCase();
    if (!cache.has(key)) {
      cache.set(key, Promise.all([findUser(q).catch(() => null), findGame(q).catch(() => null)]).then(([user, game]) => ({ user, game })));
      if (cache.size > 60) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  };

  // ------------------------------------------------------------------ cards

  const stop = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); fn(); };

  function userCard(u, q) {
    const t = u.pres?.userPresenceType ?? null;
    const canJoin = t === 2 && u.pres.placeId && u.pres.gameId;
    const status = t == null ? null : RS.pill(t, t === 2 ? `Playing ${u.pres.lastLocation || "something"}` : null);
    return el("a", { class: "sp-card", href: `/users/${u.id}/profile` },
      el("img", { class: "pic round", src: u.head, alt: "" }),
      el("div", { class: "main" },
        el("div", { class: "t" }, u.displayName, u.verified ? el("span", { class: "ver", text: "✓" }) : null),
        el("div", { class: "s" }, `@${u.name}`, u.oldName ? el("span", {}, " · was ", el("b", { text: `@${u.oldName}` })) : null),
        el("div", { class: "m" },
          u.friends != null ? el("span", {}, el("b", { text: RS.fmt(u.friends) }), " friends") : null,
          u.followers != null ? el("span", {}, el("b", { text: RS.short(u.followers) }), " followers") : null,
          u.created ? el("span", { title: `Joined ${RS.date(u.created)}` }, "Account ", el("b", { text: RS.age(u.created) })) : null,
          status)),
      el("div", { class: "acts" },
        canJoin ? RS.button("Join", stop(() => RS.join(u.pres.placeId, u.pres.gameId)), { small: true, variant: "green", icon: "play" }) : null,
        RS.button("Profile", stop(() => location.assign(`/users/${u.id}/profile`)), { small: true, variant: "ghost" })));
  }

  function gameCard(g) {
    return el("a", { class: "sp-card", href: g.href },
      el("img", { class: "pic", src: g.icon, alt: "" }),
      el("div", { class: "main" },
        el("div", { class: "t", text: g.name }),
        g.creator ? el("div", { class: "s" }, "By ", el("b", { text: g.creator }), g.creatorVerified ? el("span", { class: "ver", text: " ✓" }) : null) : null,
        el("div", { class: "m" },
          typeof g.playing === "number" ? el("span", {}, el("b", { text: RS.fmt(g.playing) }), " playing") : null,
          g.liked != null ? el("span", {}, el("b", { text: RS.pct(g.liked) }), " liked") : null)),
      el("div", { class: "acts" },
        RS.button("Smallest", stop(() => RS.quickJoin(g.placeId, "smallest")), { small: true, variant: "ghost", title: "Join the server with the fewest players" }),
        RS.button("Play", stop(() => RS.join(g.placeId)), { small: true, variant: "green", icon: "play" })));
  }

  const section = (label) => el("div", { class: "sp-sec" }, el("img", { src: RS.LOGO || chrome.runtime.getURL("icons/icon16.png"), alt: "" }), label);

  // ------------------------------------------------------------------ the floating panel

  let host = null;
  let box = null;
  let input = null;
  let seq = 0;
  let typing = 0;
  let follow = 0;

  function ensure() {
    if (host?.isConnected) return;
    host = el("div", { id: "rs-search-preview", "data-theme": RS.robloxTheme() });
    const root = host.attachShadow({ mode: "open" });
    const wrap = el("div", { class: "root native" });
    box = el("div", { class: "sp", role: "region", "aria-label": "RoSeraph search preview" });
    // Keep focus in the search box while clicking in here, so Roblox doesn't close its dropdown first.
    box.addEventListener("mousedown", (e) => { if (!e.target.closest("input")) e.preventDefault(); });
    wrap.append(box);
    root.append(el("style", { text: RS.CSS + CSS }), wrap);
    document.documentElement.append(host);
  }

  // Sit right under Roblox's suggestions (or under the search box if they aren't open), as wide as they are.
  function place() {
    if (!box || !input?.isConnected) return hide();
    const bar = input.closest(".navbar-search") || input.parentElement;
    const dd = bar?.querySelector("ul.dropdown-menu");
    const ddRect = dd?.getBoundingClientRect();
    const r = ddRect && ddRect.height > 0 ? ddRect : (input.closest(".input-group, form") || input).getBoundingClientRect();
    const width = Math.min(Math.max(r.width, 380), window.innerWidth - 16);
    box.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - width - 8))}px`;
    box.style.top = `${r.bottom + 6}px`;
    box.style.width = `${width}px`;
  }

  function show(kids) {
    ensure();
    host.dataset.theme = RS.robloxTheme();
    box.replaceChildren(...kids.flat().filter(Boolean));
    box.classList.add("on");
    place();
    if (!follow) follow = setInterval(place, 200); // Roblox's dropdown grows and shrinks as you type
  }

  function hide() {
    seq++;
    clearTimeout(typing);
    clearInterval(follow);
    follow = 0;
    box?.classList.remove("on");
  }

  const loading = () => el("div", { class: "sp-load" }, el("i", { style: "width:56px;height:56px;border-radius:50%" }), el("div", { style: "flex:1;display:grid;gap:6px" }, el("i", { style: "width:40%;height:14px" }), el("i", { style: "width:65%;height:12px" })));

  async function run(q) {
    const mine = ++seq;
    if (!q || !RS.settings.searchPreview) return hide();
    // Only show a placeholder when it could be a username; game-only matches just appear when ready.
    if (isUsername(q) && !box?.classList.contains("on")) show([section("Looking up…"), loading()]);
    const { user, game } = await lookup(q);
    if (mine !== seq || input?.value.trim() !== q || document.activeElement !== input) return;
    if (!user && !game) return hide();
    // Whichever is the stronger match goes first: an exact game name beats a username.
    const gameFirst = game && norm(game.name) === norm(q);
    const parts = [
      user ? [section(user.oldName ? "Player (past username)" : "Player"), userCard(user, q)] : null,
      game ? [section("Experience"), gameCard(game)] : null,
    ];
    show(gameFirst ? parts.reverse() : parts);
  }

  const isSearchBox = (t) => t instanceof HTMLInputElement && (t.id === "navbar-search-input" || t.matches('.navbar-search input[type="search"]'));

  document.addEventListener("input", (e) => {
    if (!isSearchBox(e.target)) return;
    input = e.target;
    clearTimeout(typing);
    const q = input.value.trim();
    if (!q) return hide();
    typing = setTimeout(() => run(q), WAIT);
  }, true);

  document.addEventListener("focusin", (e) => {
    if (!isSearchBox(e.target)) return;
    input = e.target;
    const q = input.value.trim();
    if (q) run(q);
  }, true);

  document.addEventListener("focusout", (e) => {
    if (!isSearchBox(e.target)) return;
    setTimeout(() => { if (document.activeElement !== input) hide(); }, 150);
  }, true);

  document.addEventListener("keydown", (e) => {
    if (isSearchBox(e.target) && (e.key === "Escape" || e.key === "Enter")) hide();
  }, true);

  window.addEventListener("resize", () => { if (follow) place(); });
  window.addEventListener("pagehide", hide);

  RS.searchPreview = { run, hide, lookup }; // used by the test page
})();
