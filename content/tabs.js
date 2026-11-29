// RoSeraph panel tabs: Page, Friends, Tools, Saved, Settings.
(() => {
  "use strict";
  const { el } = RS;

  // ------------------------------------------------------------------ Page

  RS.registerTab({
    id: "page",
    order: 1,
    label: "Page",
    icon: "compass",
    render: (page) => {
      const feature = RS.features.find((f) => f.types.includes(page.type) && f.panel);
      return feature ? feature.panel(page) : [];
    },
  });

  // ------------------------------------------------------------------ Friends

  const friendsLoader = async (body, ctx) => {
    const me = RS.myId();
    const ids = await RS.friendIds(me);
    if (!ids.length) {
      body.replaceChildren(RS.empty("No friends yet."));
      return;
    }
    const [users, pres, heads, watch] = await Promise.all([RS.users(ids), RS.presence(ids).catch(() => new Map()), RS.thumbs("user", ids), RS.getWatch()]);
    const starred = new Set(watch.map((w) => String(w.id)));
    const rank = (f) => ({ 2: 0, 3: 1, 1: 2 }[f.p.userPresenceType] ?? 3);
    const friends = ids
      .map((id) => ({ id, ...(users.get(id) || { name: "unknown", displayName: "Unknown" }), p: pres.get(id) || { userPresenceType: 0 } }))
      .sort((a, b) => rank(a) - rank(b) || a.displayName.localeCompare(b.displayName));
    const inGame = friends.filter((f) => rank(f) === 0);
    const online = friends.filter((f) => rank(f) < 3);
    ctx.setTitle(`Friends · ${online.length} online`);

    // Games friends are in, grouped.
    const byGame = new Map();
    for (const f of inGame) {
      const key = f.p.rootPlaceId || f.p.placeId || f.p.lastLocation;
      if (!key) continue;
      if (!byGame.has(key)) byGame.set(key, { name: f.p.lastLocation || "A game", placeId: f.p.rootPlaceId || f.p.placeId, universeId: f.p.universeId, friends: [] });
      byGame.get(key).friends.push(f);
    }

    let filter = "";
    let show = "online";
    const list = el("div", { class: "list" });

    function draw() {
      list.replaceChildren();
      let lastGroup = null;
      for (const f of friends) {
        if (filter && !`${f.name} ${f.displayName}`.toLowerCase().includes(filter)) continue;
        if (show === "online" && rank(f) === 3) continue;
        if (show === "starred" && !starred.has(f.id)) continue;
        const group = ["In game", "In Studio", "Online", "Offline"][rank(f)];
        if (group !== lastGroup) {
          list.append(el("div", { class: "group-label", text: group }));
          lastGroup = group;
        }
        const t = f.p.userPresenceType;
        const star = RS.iconButton("star", starred.has(f.id) ? "Unstar" : "Star (get alerts)", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const now = await RS.toggleWatch({ id: f.id, name: f.name, displayName: f.displayName });
          if (now) starred.add(f.id);
          else starred.delete(f.id);
          star.classList.toggle("starred", now);
          RS.toast(now ? `Starred ${f.displayName}` : `Unstarred ${f.displayName}`);
        }, `xs${starred.has(f.id) ? " starred" : ""}`);
        const join = t === 2 && f.p.placeId && f.p.gameId ? RS.button("Join", (e) => { e.preventDefault(); e.stopPropagation(); RS.join(f.p.placeId, f.p.gameId); }, { small: true, variant: "green" }) : null;
        list.append(RS.li({
          img: el("div", { class: `av ${RS.PRESENCE[t]?.[1] || "off"}` }, el("img", { class: "th round", src: heads.get(f.id) || null, alt: "" })),
          href: `/users/${f.id}/profile`,
          title: f.displayName,
          sub: t === 2 ? `Playing ${f.p.lastLocation || "a game"}` : t === 3 ? `In Studio${f.p.lastLocation ? `: ${f.p.lastLocation}` : ""}` : `@${f.name}`,
          right: el("div", { class: "row tight" }, star, join),
        }));
      }
      if (!list.childElementCount) list.append(RS.empty(show === "starred" ? "No starred friends. Tap ☆ to star someone." : "Nobody matches."));
    }

    const hot = [...byGame.values()].sort((a, b) => b.friends.length - a.friends.length).slice(0, 6);
    const hotRow = el("div", { class: "hscroll" });
    const hotJobs = [];
    for (const g of hot) {
      const img = el("img", { alt: "" });
      if (g.universeId) hotJobs.push([g.universeId, img]);
      hotRow.append(el("a", { class: "gi", href: g.placeId ? `/games/${g.placeId}` : null, title: g.name }, img, el("div", { class: "n", text: g.name }), el("div", { class: "p", text: `${g.friends.length} friend${g.friends.length > 1 ? "s" : ""}` })));
    }

    body.replaceChildren(
      RS.tiles([["In game", String(inGame.length), null, inGame.length ? "good" : ""], ["Online", String(online.length)], ["Friends", String(friends.length)], ["Starred", String(starred.size)]]),
      hot.length ? el("h4", { text: "Where your friends are" }) : null,
      hot.length ? hotRow : null,
      RS.input({ placeholder: "Search friends…", oninput: (v) => { filter = v.trim().toLowerCase(); draw(); } }),
      RS.seg([["online", "Online"], ["all", "Everyone"], ["starred", "Starred"]], show, (v) => { show = v; draw(); }),
      list
    );
    draw();
    RS.fillThumbs("game", hotJobs);
  };

  RS.registerTab({
    id: "friends",
    order: 2,
    label: "Friends",
    icon: "users",
    render: () => {
      if (!RS.myId()) return [el("div", { class: "note", text: "Log in to Roblox to see your friends here." }), RS.card("tab-starred", "Starred players", RS.starredLoader(), { icon: "star" })];
      return [
        RS.card("tab-requests", "Friend requests", RS.friendRequestsLoader, { icon: "users", startCollapsed: true, skeleton: 3 }),
        RS.card("tab-friends", "Friends", friendsLoader, { icon: "users", skeleton: 7 }),
        RS.card("tab-unfriend", "Remove friends", RS.unfriendLoader, { icon: "trash", startCollapsed: true, skeleton: 4 }),
      ];
    },
  });

  // ------------------------------------------------------------------ Tools

  function lookupCard() {
    return RS.card("tool-lookup", "Look up", async (body) => {
      let kind = "user";
      const msg = el("div", { class: "muted" });
      const go = async (q) => {
        q = q.trim().replace(/^@/, "");
        if (!q) return;
        msg.textContent = "";
        const url = (() => { try { return new URL(q); } catch { return null; } })();
        if (url) {
          if (url.protocol === "https:" && /(^|\.)roblox\.com$/i.test(url.hostname)) return location.assign(url.href);
          msg.textContent = "That link isn't on roblox.com";
          return;
        }
        if (kind === "user") {
          if (/^\d+$/.test(q)) return location.assign(`/users/${q}/profile`);
          if (!/^[A-Za-z0-9_]{3,20}$/.test(q)) { msg.textContent = "Usernames are 3–20 letters, numbers or _"; return; }
          msg.textContent = "Looking up…";
          try {
            const d = await RS.postJson("https://users.roblox.com/v1/usernames/users", { usernames: [q], excludeBannedUsers: false });
            const u = d.data?.[0];
            location.assign(u ? `/users/${u.id}/profile` : `/search/users?keyword=${encodeURIComponent(q)}`);
          } catch (err) {
            msg.textContent = err.message;
          }
          return;
        }
        if (!/^\d+$/.test(q)) { msg.textContent = "Enter a number ID (or paste a roblox.com link)"; return; }
        location.assign({ game: `/games/${q}`, item: `/catalog/${q}`, group: `/communities/${q}`, badge: `/badges/${q}`, pass: `/game-pass/${q}` }[kind]);
      };
      const input = RS.input({ placeholder: "Username, ID or roblox.com link", onenter: go });
      body.replaceChildren(
        RS.seg([["user", "Player"], ["game", "Game"], ["item", "Item"], ["group", "Community"], ["badge", "Badge"], ["pass", "Pass"]], kind, (v) => { kind = v; input.input.focus(); }),
        el("div", { class: "row tight" }, input, RS.button("Go", () => go(input.input.value), { small: true })),
        msg
      );
    }, { icon: "search", skeleton: 2 });
  }

  function jobIdCard(page) {
    return RS.card("tool-jobid", "Join a server by ID", async (body) => {
      const place = RS.input({ placeholder: "Place ID", icon: "compass", value: page.type === "game" ? page.id : "" });
      const job = RS.input({ placeholder: "Server (job) ID, or a server link", icon: "server" });
      const msg = el("div", { class: "muted", text: "Paste a job ID from a game's console, or a RoSeraph server link." });
      const go = () => {
        let p = place.input.value.trim();
        let j = job.input.value.trim();
        const m = j.match(/placeId=(\d+).*gameInstanceId=([0-9a-f-]{36})/i);
        if (m) [p, j] = [m[1], m[2]];
        if (!/^\d+$/.test(p)) return (msg.textContent = "Place ID must be a number");
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(j)) return (msg.textContent = "That doesn't look like a server ID");
        RS.join(p, j);
      };
      body.replaceChildren(place, job, el("div", { class: "spread" }, msg, RS.button("Join", go, { icon: "play", small: true, variant: "green" })));
    }, { icon: "server", startCollapsed: true, skeleton: 2 });
  }

  // Robux maths. Rates are estimates; Roblox changes them sometimes.
  const PACKS = RS.PACKS;
  const DEVEX = RS.DEVEX; // USD per Robux (DevEx rate since Sept 2025)
  const CREATOR_SHARE = 0.7; // creators keep 70% of game pass / dev product sales

  function calcCard() {
    return RS.card("tool-calc", "Robux calculator", async (body) => {
      const out = el("div", { class: "calc-out" });
      const out2 = el("div", { class: "calc-out" });
      const robux = RS.input({ placeholder: "Robux amount, e.g. 10000", icon: "gem", type: "number", oninput: () => draw() });
      const target = RS.input({ placeholder: "Robux you want to earn per sale", icon: "calc", type: "number", oninput: () => draw2() });
      const money = (n) => `$${n.toFixed(2)}`;

      function draw() {
        const r = Number(robux.input.value);
        if (!r || r < 0) return out.replaceChildren(el("span", { class: "muted", text: "Type an amount to see what it's worth." }));
        const best = PACKS[PACKS.length - 1][1] / PACKS[PACKS.length - 1][0];
        const worst = PACKS[0][1] / PACKS[0][0];
        out.replaceChildren(
          el("span", { text: "Cost to buy (big → small packs)" }), el("b", { text: `${money(r * best)} – ${money(r * worst)}` }),
          el("span", { text: "DevEx cash-out value" }), el("b", { text: money(r * DEVEX) }),
          el("span", { text: "You get from a sale at this price" }), el("b", { text: `R$ ${RS.fmt(Math.floor(r * CREATOR_SHARE))}` }),
          ...(r < 30000 ? [el("span", { class: "muted", text: "DevEx needs at least 30,000 earned Robux" }), el("span")] : [])
        );
      }
      function draw2() {
        const t = Number(target.input.value);
        if (!t || t < 0) return out2.replaceChildren(el("span", { class: "muted", text: "Type how much you want to receive." }));
        out2.replaceChildren(el("span", { text: "Set the price to" }), el("b", { text: `R$ ${RS.fmt(Math.ceil(t / CREATOR_SHARE))}` }), el("span", { class: "muted", text: "Roblox keeps 30% of each sale" }), el("span"));
      }
      body.replaceChildren(el("h4", { text: "What is it worth?" }), robux, out, el("h4", { text: "Pricing a game pass" }), target, out2, el("div", { class: "muted", text: "Estimates from standard web prices and the DevEx rate. Check Roblox for current rates." }));
      draw();
      draw2();
    }, { icon: "calc", skeleton: 3 });
  }

  function youCard() {
    return RS.card("tool-you", "Your account", async (body) => {
      const me = RS.myId();
      if (!me) {
        body.replaceChildren(RS.empty("Not logged in."));
        return;
      }
      const [u, cur, rap, month] = await Promise.all([
        RS.getJson(`https://users.roblox.com/v1/users/${me}`),
        RS.getJson(`https://economy.roblox.com/v1/users/${me}/currency`).catch(() => null),
        RS.myRap().catch(() => null),
        RS.getJson(`https://economy.roblox.com/v2/users/${me}/transaction-totals?timeFrame=Month&transactionType=summary`).catch(() => null),
      ]);
      const inc = month ? (month.incomingRobuxTotal ?? (month.salesTotal || 0) + (month.premiumStipendsTotal || 0) + (month.groupPayoutsTotal || 0) + (month.currencyPurchasesTotal || 0)) : null;
      const out = month ? Math.abs(month.outgoingRobuxTotal ?? month.purchasesTotal ?? 0) : null;
      body.replaceChildren(
        RS.tiles([
          ["Robux", RS.fmt(cur?.robux)],
          ["Your RAP", rap ? `R$ ${RS.short(rap.rap)}` : "—", rap ? `${rap.count}${rap.capped ? "+" : ""} limiteds` : "Inventory private or none"],
          ["In (30 days)", inc == null ? "—" : `R$ ${RS.short(inc)}`, month?.salesTotal ? `R$ ${RS.fmt(month.salesTotal)} from sales` : null],
          ["Spent (30 days)", out == null ? "—" : `R$ ${RS.short(out)}`],
          month?.pendingRobuxTotal ? ["Pending", `R$ ${RS.short(month.pendingRobuxTotal)}`, "Sales still on hold"] : null,
          ["Account age", RS.age(u.created), RS.date(u.created)],
          ["User ID", me],
        ]),
        el("div", { class: "row" },
          RS.button("My profile", () => location.assign(`/users/${me}/profile`), { icon: "user", small: true, variant: "ghost" }),
          RS.button("Copy my ID", () => RS.copy(me, "User ID copied"), { icon: "copy", small: true, variant: "ghost" }),
          RS.button("Transactions", () => location.assign("/transactions"), { icon: "chart", small: true, variant: "ghost" }))
      );
    }, { icon: "user", skeleton: 2 });
  }

  RS.registerTab({ id: "tools", order: 3, label: "Tools", icon: "wrench", render: (page) => [lookupCard(), youCard(), RS.card("tool-trades", "Trade checker", RS.tradesLoader(), { icon: "chart", startCollapsed: true, skeleton: 4 }), RS.card("tool-export", "Export transactions", RS.exportLoader, { icon: "chart", startCollapsed: true }), calcCard(), jobIdCard(page)] });

  // ------------------------------------------------------------------ backup (pins, starred players, history, settings)

  async function exportData() {
    const [sync, local] = await Promise.all([chrome.storage.sync.get(null), chrome.storage.local.get(["rs_recent"])]);
    const settings = Object.fromEntries(Object.keys(RS_DEFAULTS).filter((k) => k in sync).map((k) => [k, sync[k]]));
    const data = { roseraph: 1, exported: new Date().toISOString(), settings, pins: sync.rs_pins || [], watch: sync.rs_watch || [], recent: local.rs_recent || [] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    el("a", { href: url, download: `roseraph-backup-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    RS.toast("Backup saved");
  }

  // Imported files are checked field by field; anything unexpected is dropped.
  const digits = (v) => /^\d{1,20}$/.test(String(v));
  const text = (v, max = 100) => (typeof v === "string" ? v.slice(0, max) : null);
  function cleanBackup(d) {
    if (!d || typeof d !== "object" || d.roseraph !== 1) throw new Error("That isn't a RoSeraph backup file");
    const settings = {};
    for (const s of RS_SETTINGS) {
      const v = d.settings?.[s.key];
      if (v === undefined) continue;
      if (s.type === "toggle" && typeof v === "boolean") settings[s.key] = v;
      if (s.type === "select" && s.options.some(([o]) => o === v)) settings[s.key] = v;
    }
    const game = (x) => (x && digits(x.placeId) ? { placeId: String(x.placeId), universeId: digits(x.universeId) ? String(x.universeId) : null, name: text(x.name) || `Place ${x.placeId}` } : null);
    const pins = (Array.isArray(d.pins) ? d.pins : []).map(game).filter(Boolean).slice(0, 40);
    const recent = (Array.isArray(d.recent) ? d.recent : []).map((x) => { const g = game(x); return g && { ...g, at: Number(x.at) || Date.now() }; }).filter(Boolean).slice(0, 30);
    const watch = (Array.isArray(d.watch) ? d.watch : []).filter((x) => x && digits(x.id)).map((x) => ({ id: Number(x.id), name: text(x.name, 20) || String(x.id), displayName: text(x.displayName, 40) || text(x.name, 20) || String(x.id) })).slice(0, 50);
    return { settings, pins, watch, recent };
  }

  function importData() {
    const input = el("input", { type: "file", accept: ".json,application/json" });
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        if (file.size > 1_000_000) throw new Error("File is too big for a RoSeraph backup");
        const b = cleanBackup(JSON.parse(await file.text()));
        await chrome.storage.sync.set({ ...b.settings, rs_pins: b.pins, rs_watch: b.watch });
        await RS.local.set("rs_recent", b.recent);
        RS.toast(`Restored ${b.pins.length} pins, ${b.watch.length} starred players`);
        RS.render(true);
      } catch (err) {
        RS.toast(err.message.startsWith("Unexpected") ? "That file isn't valid JSON" : err.message);
      }
    });
    input.click();
  }

  // ------------------------------------------------------------------ Saved

  RS.registerTab({
    id: "saved",
    order: 4,
    label: "Saved",
    icon: "bookmark",
    render: () => [
      RS.card("saved-pins", "Pinned games", RS.savedGamesLoader("pins"), { icon: "bookmark" }),
      RS.card("saved-starred", "Starred players", RS.starredLoader(), { icon: "star" }),
      RS.card("saved-recent", "Recently visited", RS.savedGamesLoader("recent"), { icon: "clock" }),
    ],
  });

  // ------------------------------------------------------------------ Settings

  RS.settingsForm = (filter = () => true) => {
    const groups = new Map();
    for (const s of RS_SETTINGS.filter(filter)) {
      if (!groups.has(s.group)) groups.set(s.group, []);
      groups.get(s.group).push(s);
    }
    const save = (key, value) => chrome.storage.sync.set({ [key]: value }).then(() => RS.toast("Saved"));
    return [...groups].map(([group, list]) =>
      RS.card(`settings-${group}`, group, async (body) => {
        body.replaceChildren(
          ...list.map((s) => {
            if (s.type === "toggle") {
              const input = el("input", { type: "checkbox", onchange: () => save(s.key, input.checked) });
              input.checked = Boolean(RS.settings[s.key]);
              return el("label", { class: "sw" }, el("span", { text: s.label }), input);
            }
            const select = el("select", { onchange: () => save(s.key, s.number ? Number(select.value) : select.value) }, s.options.map(([v, label]) => el("option", { value: v, text: label })));
            select.value = String(RS.settings[s.key]);
            return el("label", { class: "sw" }, el("span", { text: s.label }), select);
          })
        );
      }, { icon: "sliders", skeleton: list.length })
    );
  };

  RS.registerTab({
    id: "settings",
    order: 5,
    label: "Settings",
    icon: "sliders",
    render: () => [
      ...RS.settingsForm(),
      RS.card("settings-data", "Data", async (body) => {
        body.replaceChildren(
          el("div", { class: "row" },
            RS.button("Reset settings", async () => { await chrome.storage.sync.set(RS_DEFAULTS); RS.toast("Settings reset"); }, { variant: "ghost", small: true, icon: "refresh" }),
            RS.button("Clear history", async () => { await RS.local.set("rs_recent", []); RS.toast("History cleared"); }, { variant: "ghost", small: true, icon: "trash" }),
            RS.button("Reset layout", async () => { RS.collapsed = {}; await RS.local.set("rs_collapsed", {}); RS.render(true); RS.toast("Cards expanded again"); }, { variant: "ghost", small: true, icon: "minimize" })),
          el("div", { class: "row" },
            RS.button("Back up", exportData, { variant: "ghost", small: true, icon: "copy", title: "Save pins, starred players, history and settings to a file" }),
            RS.button("Restore", importData, { variant: "ghost", small: true, icon: "refresh", title: "Load a RoSeraph backup file" })),
          el("div", { class: "muted", text: `RoSeraph v${RS.version} · all data stays in your browser · talks only to roblox.com` })
        );
      }, { icon: "trash", skeleton: 2 }),
    ],
  });
})();
