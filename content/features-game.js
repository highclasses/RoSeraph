// RoSeraph: experience (game) pages.
// On the page: quick-join bar under Play, extra rows in the About stats, server browser in the Servers tab,
// game-pass summary in the Store tab, badge stats above the badge list.
// In the panel: the same tools as cards.
(() => {
  "use strict";
  const { el } = RS;

  // ------------------------------------------------------------------ game data (cached per place)

  const gameCache = new Map();
  RS.gameData = (placeId) => {
    placeId = String(placeId);
    if (!gameCache.has(placeId)) {
      gameCache.set(
        placeId,
        (async () => {
          const uni = await RS.universeFor(placeId);
          const [games, votes, icons] = await Promise.all([
            RS.getJson(`https://games.roblox.com/v1/games?universeIds=${uni}`),
            RS.getJson(`https://games.roblox.com/v1/games/votes?universeIds=${uni}`).catch(() => null),
            RS.thumbs("game", [uni], "150x150"),
          ]);
          const g = games?.data?.[0];
          if (!g) throw new Error("Game not found");
          const v = votes?.data?.[0] || null;
          const total = v ? v.upVotes + v.downVotes : 0;
          RS.saveRecent({ placeId, universeId: uni, name: g.name });
          return { uni, g, v, like: total ? v.upVotes / total : null, icon: icons.get(String(uni)) || null };
        })().catch((err) => {
          gameCache.delete(placeId);
          throw err;
        })
      );
    }
    return gameCache.get(placeId);
  };

  RS.pinButton = (game) => {
    const btn = RS.button("Pin", async () => {
      const now = await RS.togglePin(game);
      paint(now);
      RS.toast(now ? "Pinned to Saved" : "Unpinned");
    }, { variant: "ghost", icon: "bookmark", small: true, title: "Pin this game to RoSeraph's Saved tab and your home page" });
    const paint = (on) => {
      btn.classList.toggle("on", on);
      btn.querySelector(".lbl").textContent = on ? "Pinned" : "Pin";
    };
    RS.isPinned(game.placeId).then(paint);
    return btn;
  };

  // ------------------------------------------------------------------ servers (shared by the quick bar, the Servers tab and the panel)

  const stores = new Map();
  RS.serverStore = (placeId) => {
    placeId = String(placeId);
    if (stores.has(placeId)) return stores.get(placeId);
    const st = { servers: [], at: 0, note: "", promise: null };

    async function fetchPage(url, label, onStatus) {
      const waits = [2000, 4000, 8000];
      for (let attempt = 0; ; attempt++) {
        const res = await fetch(url, { credentials: "include" });
        if (res.ok) return res.json();
        if (res.status !== 429 || attempt >= waits.length) {
          throw new Error(res.status === 429 ? "Roblox is rate limiting server lists. Wait a minute and press refresh (being logged in helps)." : `HTTP ${res.status} loading servers`);
        }
        onStatus(`Roblox says slow down… retrying ${label} in ${waits[attempt] / 1000}s`);
        await RS.sleep(waits[attempt]);
      }
    }

    st.load = (force = false, onStatus = () => {}) => {
      if (!force && st.at && Date.now() - st.at < 60000) return Promise.resolve(st.servers);
      if (st.promise) return st.promise;
      st.promise = (async () => {
        const list = [];
        let cursor = "";
        st.note = "";
        const pages = Math.max(1, Math.min(20, Number(RS.settings.serverPages) || 3));
        for (let page = 0; page < pages; page++) {
          if (page > 0) await RS.sleep(350);
          onStatus(`Loading servers… page ${page + 1} of ${pages}`);
          const url = `https://games.roblox.com/v1/games/${placeId}/servers/Public?limit=100&sortOrder=Asc&excludeFullGames=true${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
          let data;
          try {
            data = await fetchPage(url, `page ${page + 1}`, onStatus);
          } catch (err) {
            if (!list.length) throw err;
            st.note = " (stopped early: rate limited)";
            break;
          }
          list.push(...(data.data || []).filter((s) => s && s.id && typeof s.playing === "number"));
          cursor = data.nextPageCursor;
          if (!cursor) break;
        }
        st.servers = list;
        st.at = Date.now();
        return list;
      })().finally(() => {
        st.promise = null;
      });
      return st.promise;
    };
    stores.set(placeId, st);
    return st;
  };

  const PICK = {
    smallest: (p) => p.reduce((a, b) => (b.playing < a.playing ? b : a)),
    ping: (p) => p.reduce((a, b) => ((b.ping ?? 9e9) < (a.ping ?? 9e9) ? b : a)),
    random: (p) => p[Math.floor(Math.random() * p.length)],
    busiest: (p) => p.reduce((a, b) => (b.playing > a.playing ? b : a)),
  };

  RS.quickJoin = async (placeId, how) => {
    const st = RS.serverStore(placeId);
    RS.toast("Finding a server…");
    try {
      await st.load(false, (t) => RS.toast(t));
    } catch (err) {
      RS.toast(err.message);
      return;
    }
    const pool = st.servers.filter((s) => s.playing < s.maxPlayers);
    if (!pool.length) return RS.toast("No open servers found");
    RS.join(placeId, PICK[how](pool).id);
  };

  // Join any open server except the one you're in right now.
  RS.serverHop = async (placeId) => {
    let current = null;
    const me = RS.myId();
    if (me) {
      try {
        current = (await RS.presence([me])).get(String(me))?.gameId || null;
      } catch { /* hop anyway */ }
    }
    const st = RS.serverStore(placeId);
    RS.toast("Finding a different server…");
    try {
      await st.load(false, (t) => RS.toast(t));
    } catch (err) {
      RS.toast(err.message);
      return;
    }
    const pool = st.servers.filter((s) => s.playing < s.maxPlayers && s.id !== current);
    if (!pool.length) return RS.toast("No other open servers found");
    RS.join(placeId, PICK.random(pool).id);
  };

  // Creator dashboard link, for games you made yourself.
  const isMyGame = (g) => g?.creator?.type === "User" && String(g.creator.id) === String(RS.myId());
  const dashboardUrl = (uni) => `https://create.roblox.com/dashboard/creations/experiences/${uni}/overview`;
  // Opens the place in Roblox Studio (the browser asks before opening Studio).
  const openStudio = (placeId, uni) => {
    if (!/^\d+$/.test(String(placeId)) || !/^\d+$/.test(String(uni))) return;
    location.href = `roblox-studio:1+launchmode:edit+task:EditPlace+placeId:${placeId}+universeId:${uni}`;
    RS.toast("Opening Roblox Studio…");
  };
  const studioButton = (placeId, uni) => RS.button("Edit in Studio", () => openStudio(placeId, uni), { icon: "wrench", small: true, variant: "ghost", title: "Open this place in Roblox Studio" });

  // Other experiences by the same creator (user or community), most visited first.
  RS.creatorGamesLoader = (placeId) => async (body, ctx) => {
    const { uni, g } = await RS.gameData(placeId);
    const c = g.creator;
    if (!c?.id) {
      body.replaceChildren(RS.empty("Unknown creator."));
      return;
    }
    ctx.setTitle(`More from ${c.name}`);
    const url = c.type === "Group"
      ? `https://games.roblox.com/v2/groups/${c.id}/gamesV2?accessFilter=Public&limit=50&sortOrder=Desc`
      : `https://games.roblox.com/v2/users/${c.id}/games?accessFilter=Public&limit=50&sortOrder=Desc`;
    const list = ((await RS.getJson(url)).data || []).filter((x) => String(x.id) !== String(uni)).sort((a, b) => (b.placeVisits || 0) - (a.placeVisits || 0));
    if (!list.length) {
      body.replaceChildren(RS.empty("No other public experiences."));
      return;
    }
    const row = el("div", { class: "hscroll" });
    const jobs = [];
    for (const x of list.slice(0, 15)) {
      const img = el("img", { alt: "" });
      jobs.push([x.id, img]);
      row.append(el("a", { class: "gi", href: `/games/${x.rootPlace?.id}`, title: x.name }, img, el("div", { class: "n", text: x.name }), el("div", { class: "p", text: `${RS.short(x.placeVisits)} visits` }),
        x.rootPlace?.id ? RS.button("Play", (e) => { e.preventDefault(); e.stopPropagation(); RS.join(x.rootPlace.id); }, { small: true, icon: "play" }) : null));
    }
    body.replaceChildren(row, el("a", { class: "muted", href: c.type === "Group" ? `/communities/${c.id}` : `/users/${c.id}/profile`, text: `See ${c.name}'s page →` }));
    RS.fillThumbs("game", jobs);
  };

  const quickButtons = (placeId) => [
    RS.button("Smallest", () => RS.quickJoin(placeId, "smallest"), { icon: "minimize", small: true, title: "Join the server with the fewest players" }),
    RS.button("Best ping", () => RS.quickJoin(placeId, "ping"), { icon: "zap", small: true, title: "Join the server with the lowest average ping" }),
    RS.button("Random", () => RS.quickJoin(placeId, "random"), { icon: "shuffle", small: true }),
    RS.button("Busiest", () => RS.quickJoin(placeId, "busiest"), { icon: "users", small: true, variant: "ghost", title: "Join the fullest server that still has room" }),
    RS.button("Server hop", () => RS.serverHop(placeId), { icon: "refresh", small: true, variant: "ghost", title: "Join a different server from the one you're in" }),
  ];

  const pingClass = (ms) => (ms == null ? "" : ms < 100 ? "good" : ms < 200 ? "warn" : "bad");

  // Where a server is: Roblox's join service returns its address (signed in only; nothing launches),
  // which RS.SERVER_REGIONS turns into a city. One request at a time, cached per server.
  const regionCache = new Map();
  let regionQueue = Promise.resolve();
  RS.serverRegion = (placeId, gameId) => {
    if (!regionCache.has(gameId)) {
      const job = regionQueue.then(async () => {
        const d = await RS.postJson("https://gamejoin.roblox.com/v1/join-game-instance", { placeId: Number(placeId), gameId, gameJoinAttemptId: crypto.randomUUID(), isTeleport: false });
        const ip = d?.joinScript?.UdmuxEndpoints?.[0]?.Address || d?.joinScript?.MachineAddress || "";
        const m = /^128\.116\.(\d+)\./.exec(ip);
        return m ? RS.SERVER_REGIONS[m[1]] || null : null;
      }).catch(() => null);
      regionQueue = job.then(() => RS.sleep(150));
      regionCache.set(gameId, job);
    }
    return regionCache.get(gameId);
  };

  // "📍 Frankfurt, DE · 87 ms" under each server.
  const serverWhere = (placeId, s) => {
    const region = el("span", { text: RS.myId() ? "Finding region…" : "Sign in to see region" });
    if (RS.myId()) RS.serverRegion(placeId, s.id).then((r) => { region.textContent = r || "Region unknown"; });
    return el("div", { class: "srv-where" }, "📍 ", region, " · ", el("span", { class: `ping ${pingClass(s.ping)}`, text: `${s.ping ?? "?"} ms ping` }));
  };

  // Full server browser. cols = lay rows out in columns (used on the wide Servers tab).
  RS.serverBrowser = (placeId, { cols = false } = {}) => async (body, ctx) => {
    const st = RS.serverStore(placeId);
    let sort = RS.settings.serverSort;
    let minFree = 1;
    const step = cols ? 24 : 20;
    let shown = step;
    const status = el("div", { class: "muted" });
    const summary = el("div");
    const list = el("div", { class: `srv-list${cols ? " cols" : ""}` });

    const sorters = {
      "players-asc": (a, b) => a.playing - b.playing,
      "players-desc": (a, b) => b.playing - a.playing,
      "ping-asc": (a, b) => (a.ping ?? 9e9) - (b.ping ?? 9e9),
    };

    const freeSelect = el(
      "select",
      { title: "Only show servers with at least this many free slots", onchange: () => { minFree = Number(freeSelect.value); shown = step; draw(); } },
      [1, 2, 3, 5, 10].map((n) => el("option", { value: n, text: n === 1 ? "Any free slot" : `${n}+ free slots` }))
    );

    function draw() {
      const all = st.servers.filter((s) => s.maxPlayers - s.playing >= minFree).sort(sorters[sort] || sorters["players-asc"]);
      const players = st.servers.reduce((a, s) => a + s.playing, 0);
      const pings = st.servers.map((s) => s.ping).filter((p) => typeof p === "number");
      const avgPing = pings.length ? Math.round(pings.reduce((a, b) => a + b, 0) / pings.length) : null;
      summary.replaceChildren(
        RS.tiles([
          ["Open servers", RS.fmt(st.servers.length)],
          ["Players in them", RS.short(players), RS.fmt(players)],
          ["Avg ping", avgPing != null ? `${avgPing} ms` : "—", null, pingClass(avgPing)],
          ["Matching", RS.fmt(all.length)],
        ])
      );
      list.replaceChildren();
      const faceJobs = [];
      for (const s of all.slice(0, shown)) {
        const pct = Math.min(100, Math.round((s.playing / s.maxPlayers) * 100));
        const faces = el("div", { class: "faces" });
        if (RS.settings.serverFaces) {
          const tokens = (s.playerTokens || []).slice(0, 6);
          for (const tok of tokens) {
            const img = el("img", { alt: "" });
            faces.append(img);
            faceJobs.push([tok, img]);
          }
          const extra = s.playing - tokens.length;
          if (extra > 0) faces.append(el("span", { class: "more", text: `+${extra}` }));
        }
        list.append(
          el(
            "div",
            { class: "srv" },
            el(
              "div",
              { class: "main" },
              el("div", { class: "srv-top" }, el("b", { text: `${s.playing}/${s.maxPlayers}` }), el("span", { class: "muted", text: `${Math.round(s.fps ?? 0)} fps` })),
              serverWhere(placeId, s),
              el("div", { class: "meter thin" }, el("i", { style: `width:${pct}%` })),
              RS.settings.serverFaces && faces.querySelector("img") ? faces : null
            ),
            el(
              "div",
              { class: "srv-act" },
              RS.iconButton("link", "Copy a link that joins this server", () => RS.copy(RS.serverLink(placeId, s.id), "Server link copied"), "xs"),
              RS.button("Join", () => RS.join(placeId, s.id), { small: true })
            )
          )
        );
      }
      if (all.length > shown) list.append(RS.button(`Show more (${all.length - shown} left)`, () => { shown += step; draw(); }, { variant: "ghost", small: true }));
      if (!all.length) list.append(RS.empty("No public servers match right now."));
      if (faceJobs.length) {
        RS.faces(faceJobs.map((j) => j[0])).then((map) => {
          for (const [tok, img] of faceJobs) {
            const url = map.get(tok);
            if (url) img.src = url;
          }
        });
      }
    }

    async function load(force) {
      status.textContent = "Loading servers…";
      try {
        await st.load(force, (t) => (status.textContent = t));
        status.textContent = `${st.servers.length} open servers loaded${st.note} · ping is each server's average, not yours`;
      } catch (err) {
        status.textContent = "";
        if (!st.servers.length) {
          summary.replaceChildren();
          list.replaceChildren(el("div", { class: "error" }, el("span", { text: err.message }), RS.button("Retry", () => load(true), { variant: "ghost", small: true, icon: "refresh" })));
          return;
        }
      }
      draw();
    }

    ctx.extra.append(RS.iconButton("refresh", "Reload servers", () => load(true), "xs"));
    body.replaceChildren(
      el("div", { class: "row" }, quickButtons(placeId)),
      el("div", { class: "spread" }, RS.seg([["players-asc", "Fewest"], ["players-desc", "Most"], ["ping-asc", "Best ping"]], sort, (v) => { sort = v; shown = step; draw(); }), freeSelect),
      summary,
      status,
      list
    );
    await load(false);
  };

  // ------------------------------------------------------------------ passes & badges

  // Shared grid for game passes and developer products: a For sale / Off sale filter, search, and "Show more".
  // items: [{ id, name, price, forSale, owned, href, tip, thumb: [kind, id] | null }]
  function shopGrid(items, { compact, kind, noun }) {
    const me = RS.myId();
    const off = items.filter((p) => !p.forSale);
    const step = compact ? 30 : 60;
    let show = "all";
    let query = "";
    let limit = step;
    const wrap = el("div", { class: compact ? "hscroll" : "grid" });
    const more = el("div");
    const count = el("div", { class: "muted" });

    const draw = () => {
      const q = query.trim().toLowerCase();
      const list = items.filter((p) =>
        (show === "all" || (show === "sale" && p.forSale) || (show === "off" && !p.forSale) || (show === "owned" && p.owned)) &&
        (!q || p.name.toLowerCase().includes(q) || String(p.id) === q));
      const jobs = new Map();
      wrap.replaceChildren(...list.slice(0, limit).map((p) => {
        const img = el("img", { alt: "" });
        if (p.thumb) {
          if (!jobs.has(p.thumb[0])) jobs.set(p.thumb[0], []);
          jobs.get(p.thumb[0]).push([p.thumb[1], img]);
        }
        return el(p.href ? "a" : "div", { class: `gi${p.owned ? " owned" : ""}${p.forSale ? "" : " off"}`, href: p.href || null, title: p.tip },
          img,
          el("div", { class: "n", text: p.name }),
          el("div", { class: "p", text: p.owned ? "✓ Owned" : p.forSale ? `R$ ${RS.fmt(p.price)}` : "Off sale" }));
      }));
      if (!list.length) wrap.replaceChildren(RS.empty(q ? `No ${noun} match "${query.trim()}".` : `No ${noun} here.`));
      count.textContent = list.length > limit ? `Showing ${limit} of ${list.length}` : `${list.length} ${noun}`;
      more.replaceChildren(list.length > limit ? RS.button(`Show ${Math.min(step, list.length - limit)} more`, () => { limit += step; draw(); }, { variant: "ghost", small: true }) : "");
      for (const [k, pairs] of jobs) RS.fillThumbs(k, pairs);
    };

    const search = RS.input({ placeholder: `Search ${noun}`, oninput: (v) => { query = v; limit = step; draw(); } });
    const seg = RS.seg([
      ["all", "All"],
      ["sale", `For sale · ${items.length - off.length}`],
      ["off", `Off sale · ${off.length}`],
      me && kind === "pass" && items.some((p) => p.owned) ? ["owned", "Owned"] : null,
    ], show, (v) => { show = v; limit = step; draw(); });
    draw();
    return [el("div", { class: "shop-tools" }, seg, items.length > 12 ? search : null), count, wrap, more];
  }

  const priceTiles = (items) => {
    const prices = items.filter((p) => p.forSale && typeof p.price === "number").map((p) => p.price);
    return [
      prices.length ? ["Cheapest", `R$ ${RS.fmt(Math.min(...prices))}`] : null,
      prices.length ? ["Priciest", `R$ ${RS.fmt(Math.max(...prices))}`] : null,
    ];
  };

  // For sale first (cheapest first), then off sale (newest first).
  const shopSort = (a, b) => (a.forSale !== b.forSale ? (a.forSale ? -1 : 1) : a.forSale ? a.price - b.price : b.created - a.created);

  RS.passesLoader = (placeId, { compact = false } = {}) => async (body, ctx) => {
    const uni = await RS.universeFor(placeId);
    const raw = [];
    let token = "";
    for (let i = 0; i < 5; i++) {
      const d = await RS.getJson(`https://apis.roblox.com/game-passes/v1/universes/${uni}/game-passes?passView=Full&pageSize=100${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`);
      raw.push(...(d.gamePasses || []));
      token = d.nextPageToken;
      if (!token) break;
    }
    if (!raw.length) {
      body.replaceChildren(RS.empty("This experience has no game passes."));
      return;
    }
    const items = raw.map((p) => {
      const forSale = !!p.isForSale && typeof p.price === "number";
      const name = p.displayName || p.name || `Pass ${p.id}`;
      return {
        id: p.id,
        name,
        price: p.price,
        forSale,
        owned: !!p.isOwned,
        href: `/game-pass/${p.id}`,
        created: Date.parse(p.created) || 0,
        tip: `${name}\nPass ID ${p.id}${forSale ? "" : "\nOff sale (Roblox's store hides it)"}${p.created ? `\nMade ${RS.date(p.created)}` : ""}`,
        thumb: ["pass", p.id],
      };
    }).sort(shopSort);
    const forSale = items.filter((p) => p.forSale);
    const owned = items.filter((p) => p.owned);
    const total = forSale.reduce((a, p) => a + p.price, 0);
    const left = forSale.filter((p) => !p.owned).reduce((a, p) => a + p.price, 0);
    ctx.setTitle(`Game passes · ${items.length}`);
    body.replaceChildren(
      RS.tiles([
        ["For sale", `${forSale.length}/${items.length}`],
        ["Off sale", String(items.length - forSale.length), "Hidden from Roblox's store"],
        ["Buy them all", `R$ ${RS.short(total)}`, `R$ ${RS.fmt(total)}`],
        RS.myId() ? ["You own", `${owned.length}`, owned.length ? null : "none yet"] : null,
        RS.myId() && owned.length ? ["Left to buy", `R$ ${RS.short(left)}`, `R$ ${RS.fmt(left)}`] : null,
        ...priceTiles(items),
      ]),
      ...shopGrid(items, { compact, kind: "pass", noun: "passes" })
    );
  };

  // Developer products: the in-game purchases (currency packs, boosts...). Roblox doesn't list them on the site.
  RS.productsLoader = (placeId, { compact = false } = {}) => async (body, ctx) => {
    const uni = await RS.universeFor(placeId);
    const raw = [];
    let cursor = "";
    for (let i = 0; i < 5; i++) {
      const d = await RS.getJson(`https://apis.roblox.com/developer-products/v2/universes/${uni}/developerproducts?limit=400${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      raw.push(...(d.developerProducts || []));
      cursor = d.nextPageCursor;
      if (!cursor) break;
    }
    if (!raw.length) {
      body.replaceChildren(RS.empty("This experience has no developer products."));
      return;
    }
    const items = raw.map((p) => {
      const name = p.DisplayName || p.displayName || p.Name || `Product ${p.ProductId}`;
      const price = typeof p.PriceInRobux === "number" ? p.PriceInRobux : null;
      const forSale = !!p.IsForSale && price != null;
      const icon = p.DisplayIconImageAssetId || p.IconImageAssetId;
      const desc = String(p.DisplayDescription || p.Description || "").trim();
      return {
        id: p.DeveloperProductId ?? p.ProductId,
        name,
        price,
        forSale,
        owned: false,
        href: null,
        created: Date.parse(p.Created) || 0,
        tip: `${name}${desc ? `\n${desc.slice(0, 200)}` : ""}\nDeveloper product ${p.DeveloperProductId ?? "?"} · product ${p.ProductId ?? "?"}${forSale ? "" : "\nOff sale"}${p.Created ? `\nMade ${RS.date(p.Created)}` : ""}${p.Updated ? ` · changed ${RS.ago(p.Updated)}` : ""}`,
        thumb: icon ? ["asset", icon] : null,
      };
    }).sort(shopSort);
    const forSale = items.filter((p) => p.forSale);
    ctx.setTitle(`Developer products · ${items.length}${cursor ? "+" : ""}`);
    body.replaceChildren(
      RS.tiles([
        ["For sale", `${forSale.length}/${items.length}`],
        ["Off sale", String(items.length - forSale.length)],
        ...priceTiles(items),
      ]),
      ...shopGrid(items, { compact, kind: "product", noun: "products" }),
      el("div", { class: "muted", text: "Bought inside the game, not on the website. Off-sale products can't be bought at all." })
    );
  };

  RS.badgesLoader = (placeId, { compact = false } = {}) => async (body, ctx) => {
    const uni = await RS.universeFor(placeId);
    const all = [];
    let cursor = "";
    for (let i = 0; i < 5; i++) {
      const d = await RS.getJson(`https://badges.roblox.com/v1/universes/${uni}/badges?limit=100&sortOrder=Asc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      all.push(...(d.data || []));
      cursor = d.nextPageCursor;
      if (!cursor) break;
    }
    if (!all.length) {
      body.replaceChildren(RS.empty("This experience has no badges."));
      return;
    }
    const me = RS.myId();
    const owned = new Map();
    if (me) {
      for (const part of RS.chunk(all.map((b) => b.id), 100)) {
        try {
          const d = await RS.getJson(`https://badges.roblox.com/v1/users/${me}/badges/awarded-dates?badgeIds=${part.join(",")}`);
          for (const x of d.data || []) owned.set(x.badgeId, x.awardedDate);
        } catch { /* optional */ }
      }
    }
    const rate = (b) => b.statistics?.winRatePercentage ?? 0;
    const rates = all.map(rate);
    ctx.setTitle(`Badges · ${all.length}`);

    let sort = compact ? "rare" : "default";
    let shown = compact ? 6 : 20;
    const list = el("div", { class: "list" });

    function draw() {
      let arr = [...all];
      if (sort === "rare") arr.sort((a, b) => rate(a) - rate(b));
      else if (sort === "easy") arr.sort((a, b) => rate(b) - rate(a));
      else if (sort === "missing") arr = arr.filter((b) => !owned.has(b.id)).sort((a, b) => rate(b) - rate(a));
      else if (sort === "owned") arr = arr.filter((b) => owned.has(b.id));
      list.replaceChildren();
      const jobs = [];
      for (const b of arr.slice(0, shown)) {
        const img = el("img", { class: "th", alt: "" });
        jobs.push([b.id, img]);
        const got = owned.get(b.id);
        list.append(
          RS.li({
            img,
            href: `/badges/${b.id}`,
            title: b.displayName || b.name,
            sub: `${RS.pct(rate(b))} of players · ${RS.short(b.statistics?.awardedCount)} awarded${b.statistics?.pastDayAwardedCount ? ` · ${RS.short(b.statistics.pastDayAwardedCount)} today` : ""}`,
            extra: el("div", { class: "meter thin" }, el("i", { style: `width:${Math.max(1.5, Math.min(100, rate(b) * 100))}%` })),
            right: got ? el("span", { class: "pill ingame", title: `Earned ${RS.date(got)}` }, "✓ Owned") : null,
          })
        );
      }
      if (arr.length > shown) list.append(RS.button(`Show more (${arr.length - shown} left)`, () => { shown += 20; draw(); }, { variant: "ghost", small: true }));
      if (!arr.length) list.append(RS.empty(sort === "missing" ? "You have every badge. Nice!" : "Nothing here."));
      RS.fillThumbs("badge", jobs);
    }

    body.replaceChildren(
      RS.tiles([
        ["Badges", String(all.length)],
        me ? ["You own", `${owned.size}/${all.length}`, all.length ? `${Math.round((owned.size / all.length) * 100)}% complete` : null, owned.size === all.length ? "good" : ""] : null,
        ["Rarest", RS.pct(Math.min(...rates))],
        ["Easiest", RS.pct(Math.max(...rates))],
      ]),
      RS.seg([["default", "All"], ["rare", "Rarest"], ["easy", "Easiest"], me ? ["missing", "Missing"] : null, me ? ["owned", "Owned"] : null], sort, (v) => { sort = v; shown = compact ? 6 : 20; draw(); }),
      list
    );
    draw();
  };

  // ------------------------------------------------------------------ panel cards

  function heroCard(page) {
    return RS.card("game-hero", "Experience", async (body) => {
      const { uni, g, v, like, icon } = await RS.gameData(page.id);
      body.replaceChildren(
        el("div", { class: "hero" },
          el("img", { class: "hero-img", src: icon, alt: "" }),
          el("div", { class: "hero-main" },
            el("h2", { text: g.name }),
            el("div", { class: "sub" }, `by ${g.creator?.name ?? "?"}${g.creator?.hasVerifiedBadge ? " ✓" : ""}`),
            el("div", { class: "row" }, RS.pill(2, `${RS.fmt(g.playing)} playing`)))),
        el("div", { class: "row" },
          RS.button("Play", () => RS.join(page.id), { icon: "play", variant: "green" }),
          RS.pinButton({ placeId: page.id, universeId: uni, name: g.name }),
          isMyGame(g) ? RS.button("Dashboard", () => window.open(dashboardUrl(uni), "_blank", "noopener"), { icon: "external", small: true, variant: "ghost" }) : null,
          isMyGame(g) ? studioButton(page.id, uni) : null,
          RS.iconButton("link", "Copy game link", () => RS.copy(`https://www.roblox.com/games/${page.id}`, "Game link copied"))),
        RS.tiles([
          ["Visits", RS.short(g.visits), RS.fmt(g.visits)],
          ["Favorites", RS.short(g.favoritedCount), RS.fmt(g.favoritedCount)],
          ["Liked", like == null ? "—" : RS.pct(like), v ? `${RS.short(v.upVotes)} 👍 · ${RS.short(v.downVotes)} 👎` : null, like == null ? "" : like >= 0.8 ? "good" : like < 0.6 ? "bad" : "warn"],
          ["Server size", String(g.maxPlayers)],
          ["Created", RS.date(g.created)],
          ["Updated", RS.ago(g.updated), RS.date(g.updated)],
        ]),
        g.price ? el("div", { class: "note", text: `Paid access: R$ ${RS.fmt(g.price)}` }) : null,
        RS.rows([["Place ID", page.id, page.id], ["Universe ID", uni, uni], String(g.rootPlaceId) !== String(page.id) ? ["Start place", String(g.rootPlaceId), g.rootPlaceId] : null])
      );
    }, { icon: "compass", skeleton: 6 });
  }

  function linkedServerCard(page) {
    return RS.card("game-linked", "Shared server link", async (body) => {
      body.replaceChildren(
        el("div", { class: "muted", text: `Server ${page.gameInstanceId}` }),
        RS.button("Join this server", () => RS.join(page.id, page.gameInstanceId), { icon: "play", variant: "green" })
      );
    }, { icon: "link", skeleton: 1 });
  }

  // Friends who are in this game right now (only ones whose privacy lets you see where they are).
  RS.friendsHereLoader = (placeId) => async (body, ctx) => {
    const me = RS.myId();
    if (!me) {
      body.replaceChildren(RS.empty("Log in to see which friends are playing."));
      return;
    }
    const [uni, ids] = await Promise.all([RS.universeFor(placeId).catch(() => null), RS.friendIds(me)]);
    if (!ids.length) {
      body.replaceChildren(RS.empty("No friends to check."));
      return;
    }
    const pres = await RS.presence(ids);
    const here = [...pres.values()].filter((p) => p.userPresenceType === 2 &&
      ((uni && String(p.universeId) === String(uni)) || String(p.rootPlaceId) === String(placeId) || String(p.placeId) === String(placeId)));
    ctx.setTitle(`Friends in this game · ${here.length}`);
    if (!here.length) {
      body.replaceChildren(RS.empty("None of your friends are in this game right now."));
      return;
    }
    const users = await RS.users(here.map((p) => p.userId));
    const jobs = [];
    const list = el("div", { class: "srv-list cols" });
    for (const p of here) {
      const u = users.get(String(p.userId)) || { name: `User ${p.userId}` };
      const img = el("img", { class: "th round", alt: "" });
      jobs.push([p.userId, img]);
      const join = p.gameId
        ? RS.button("Join", (e) => { e.preventDefault(); e.stopPropagation(); RS.join(p.placeId || placeId, p.gameId); }, { icon: "play", small: true })
        : el("span", { class: "muted", title: "Their privacy settings don't allow joining", text: "Can't join" });
      list.append(RS.li({ img, href: `/users/${p.userId}/profile`, title: u.displayName || u.name, sub: `@${u.name}`, right: join }));
    }
    body.replaceChildren(list);
    RS.fillThumbs("user", jobs);
  };

  // ------------------------------------------------------------------ on-page widgets

  function statLi(label, valueText) {
    const value = el("p", { class: "text-lead font-caption-body", text: valueText });
    const li = el("li", { class: "game-stat", title: "Added by RoSeraph" }, el("p", { class: "text-label text-overflow font-caption-header", text: label }), value);
    li.setValue = (t) => (value.textContent = t);
    return li;
  }

  function addInline(page) {
    const placeId = page.id;

    // 1. A plain row of Roblox-style buttons right under Play / favourite / vote
    RS.inline("game-quickbar", {
      find: () => document.querySelector(".game-calls-to-action .game-buttons-container") || document.getElementById("game-details-play-button-container"),
      where: "afterend",
      tight: true,
      build: (container) => {
        const row = el("div", { class: "qrow" },
          RS.button("Smallest server", () => RS.quickJoin(placeId, "smallest"), { icon: "minimize", small: true, variant: "ghost", title: "Join the server with the fewest players" }),
          RS.button("Best ping", () => RS.quickJoin(placeId, "ping"), { icon: "zap", small: true, variant: "ghost", title: "Join the server with the lowest average ping" }),
          RS.button("Random", () => RS.quickJoin(placeId, "random"), { icon: "shuffle", small: true, variant: "ghost", title: "Join a random server" }),
          RS.button("Server hop", () => RS.serverHop(placeId), { icon: "refresh", small: true, variant: "ghost", title: "Join a different server from the one you're in" }),
          RS.button("All servers", () => {
            const tab = document.querySelector("#tab-game-instances a, #tab-game-instances");
            tab?.click();
            setTimeout(() => document.getElementById("game-instances")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
          }, { icon: "server", small: true, variant: "ghost", title: "Open the server browser" }),
          RS.iconButton("link", "Copy game link", () => RS.copy(`https://www.roblox.com/games/${placeId}`, "Game link copied")));
        container.append(row);
        RS.gameData(placeId).then(({ uni, g }) => {
          row.insertBefore(RS.pinButton({ placeId, universeId: uni, name: g.name }), row.lastElementChild);
          if (isMyGame(g)) row.insertBefore(studioButton(placeId, uni), row.lastElementChild);
          if (isMyGame(g)) row.insertBefore(RS.button("Dashboard", () => window.open(dashboardUrl(uni), "_blank", "noopener"), { icon: "external", small: true, variant: "ghost", title: "Open this experience in the Creator Dashboard" }), row.lastElementChild);
        }).catch(() => {});
      },
    });

    // 2. Extra rows in Roblox's own About stats list (native Roblox styling)
    const likeLi = statLi("Liked", "…");
    const ratioLi = statLi("Likes / dislikes", "…");
    RS.inline("game-stat-like", { find: "ul.game-stat-container", where: "beforeend", native: true, build: () => likeLi });
    RS.inline("game-stat-ratio", { find: "ul.game-stat-container", where: "beforeend", native: true, build: () => ratioLi });
    RS.inline("game-stat-place", { find: "ul.game-stat-container", where: "beforeend", native: true, build: () => statLi("Place ID", placeId) });
    const uniLi = statLi("Universe ID", "…");
    RS.inline("game-stat-universe", { find: "ul.game-stat-container", where: "beforeend", native: true, build: () => uniLi });
    RS.gameData(placeId).then(({ uni, v, like }) => {
      likeLi.setValue(like == null ? "—" : RS.pct(like));
      ratioLi.setValue(v ? `${RS.short(v.upVotes)} / ${RS.short(v.downVotes)}` : "—");
      uniLi.setValue(uni);
    }).catch(() => {});

    // 2b. Other experiences by the same creator, under the About stats
    RS.inline("game-creator", {
      find: () => document.querySelector(".game-stats-container") || document.querySelector("ul.game-stat-container"),
      where: "afterend",
      build: (c) => RS.inlineCard(c, "creator-games", "More from this creator", RS.creatorGamesLoader(placeId), { icon: "compass", lazy: true, skeleton: 2 }),
    });

    // 3. Server browser at the top of the Servers tab
    RS.inline("game-servers", {
      find: "#game-instances",
      where: "afterbegin",
      build: (c) => RS.inlineCard(c, "servers", "Server browser", RS.serverBrowser(placeId, { cols: true }), { icon: "server", lazy: true, skeleton: 5 }),
    });

    // 3b. Friends in this game, above the server browser (needs you logged in)
    if (RS.settings.friendsInGame && RS.myId()) {
      RS.inline("game-friends", {
        find: "#game-instances",
        where: "afterbegin",
        build: (c) => RS.inlineCard(c, "friends-here", "Friends in this game", RS.friendsHereLoader(placeId), { icon: "users", lazy: true, skeleton: 2 }),
      });
    }

    // 4. Game-pass summary at the top of the Store tab
    RS.inline("game-store", {
      find: "#store",
      where: "afterbegin",
      build: (c) => {
        RS.inlineCard(c, "passes", "Game passes", RS.passesLoader(placeId, { compact: true }), { icon: "ticket", lazy: true });
        RS.inlineCard(c, "products", "Developer products", RS.productsLoader(placeId, { compact: true }), { icon: "ticket", lazy: true, startCollapsed: true });
      },
    });

    // 5. Badge stats above Roblox's badge list
    RS.inline("game-badges", {
      find: ".game-badges-list",
      where: "beforebegin",
      build: (c) => RS.inlineCard(c, "badges", "Badge stats", RS.badgesLoader(placeId, { compact: true }), { icon: "award", lazy: true }),
    });
  }

  RS.features.push({
    types: ["game"],
    setting: "inlineGame",
    inline: addInline,
    panel: (page) => [
      page.gameInstanceId ? linkedServerCard(page) : null,
      heroCard(page),
      RS.myId() ? RS.card("game-friends", "Friends in this game", RS.friendsHereLoader(page.id), { icon: "users", skeleton: 2 }) : null,
      RS.card("game-servers", "Server browser", RS.serverBrowser(page.id), { icon: "server", skeleton: 5 }),
      RS.card("game-passes", "Game passes", RS.passesLoader(page.id), { icon: "ticket", startCollapsed: true }),
      RS.card("game-products", "Developer products", RS.productsLoader(page.id), { icon: "ticket", startCollapsed: true }),
      RS.card("game-badges", "Badges", RS.badgesLoader(page.id), { icon: "award", startCollapsed: true }),
      RS.card("game-creator", "More from this creator", RS.creatorGamesLoader(page.id), { icon: "compass", startCollapsed: true }),
    ],
  });
})();
