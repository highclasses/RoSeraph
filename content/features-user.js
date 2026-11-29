// RoSeraph: profile pages.
// On the page: a slim row of chips under the profile header (status + join, age, ID, past names, RAP, premium)
// and one "Insights" section with tabs (limiteds, communities, experiences, wearing, mutual friends).
(() => {
  "use strict";
  const { el } = RS;

  const userCache = new Map();
  RS.userData = (id) => {
    id = String(id);
    if (!userCache.has(id)) {
      userCache.set(
        id,
        (async () => {
          const [u, heads, counts, presence, names, premium] = await Promise.all([
            RS.getJson(`https://users.roblox.com/v1/users/${id}`),
            RS.thumbs("user", [id], "150x150"),
            Promise.all(["friends/count", "followers/count", "followings/count"].map((p) => RS.getJson(`https://friends.roblox.com/v1/users/${id}/${p}`).then((d) => d.count).catch(() => null))),
            RS.myId() ? RS.presence([id]).then((m) => m.get(id) || null).catch(() => null) : Promise.resolve(null),
            RS.getJson(`https://users.roblox.com/v1/users/${id}/username-history?limit=50&sortOrder=Desc`).then((d) => (d.data || []).map((x) => x.name)).catch(() => []),
            RS.myId() ? RS.getJson(`https://premiumfeatures.roblox.com/v1/users/${id}/validate-membership`, { tries: 1 }).then((d) => d === true).catch(() => null) : Promise.resolve(null),
          ]);
          return { u, head: heads.get(id) || null, counts, p: presence, names, premium };
        })().catch((err) => {
          userCache.delete(id);
          throw err;
        })
      );
    }
    return userCache.get(id);
  };

  RS.starButton = (user) => {
    const btn = RS.button("Star", async () => {
      const now = await RS.toggleWatch(user);
      paint(now);
      RS.toast(now ? `Starred: you'll get a notification when ${user.displayName || user.name} starts playing` : "Unstarred");
    }, { variant: "ghost", icon: "star", small: true, title: "Star this player to get notified when they start playing" });
    const paint = (on) => {
      btn.classList.toggle("on", on);
      btn.querySelector(".lbl").textContent = on ? "Starred" : "Star";
    };
    RS.isWatched(user.id).then(paint);
    return btn;
  };

  const isMe = (id) => RS.myId() != null && RS.myId() === String(id);

  function statusBits(p, id) {
    if (!RS.myId()) return [el("span", { class: "pill", text: "Log in to see status" })];
    if (!p) return [el("span", { class: "pill", text: "Status hidden" })];
    const offline = p.userPresenceType === 0 || p.userPresenceType === 4;
    const last = offline && p.lastOnline && new Date(p.lastOnline).getFullYear() > 2010 ? `Last online ${RS.ago(p.lastOnline)}` : null;
    const bits = [RS.pill(p.userPresenceType, p.userPresenceType === 2 && p.lastLocation ? `Playing ${p.lastLocation}` : p.userPresenceType === 3 && p.lastLocation ? `In Studio: ${p.lastLocation}` : last)];
    if (isMe(id)) return bits; // no "Join them" on your own profile
    if (p.userPresenceType === 2 && p.placeId && p.gameId) bits.push(RS.button("Join them", () => RS.join(p.placeId, p.gameId), { icon: "play", small: true, variant: "green" }));
    else if (p.userPresenceType === 2 && p.placeId) bits.push(RS.button("Open game", () => location.assign(`/games/${p.placeId}`), { icon: "external", small: true, variant: "ghost" }));
    else if (p.userPresenceType === 2) bits.push(el("span", { class: "muted", text: "(their game is private)" }));
    return bits;
  }

  // ------------------------------------------------------------------ loaders

  const overviewLoader = (id, { inline = false } = {}) => async (body) => {
    const { u, head, counts, p, names, premium } = await RS.userData(id);
    const user = { id: u.id, name: u.name, displayName: u.displayName };
    const pieces = [];
    if (!inline) {
      pieces.push(
        el("div", { class: "hero" },
          el("img", { class: "hero-img round", src: head, alt: "" }),
          el("div", { class: "hero-main" },
            el("h2", { text: u.displayName }),
            el("div", { class: "sub" }, `@${u.name}${u.hasVerifiedBadge ? " ✓" : ""}`),
            u.isBanned ? el("span", { class: "pill bad", text: "Banned" }) : null))
      );
    }
    pieces.push(
      el("div", { class: "spread" },
        el("div", { class: "row" }, statusBits(p, id)),
        el("div", { class: "row" },
          isMe(id) ? null : RS.starButton(user),
          RS.iconButton("copy", "Copy user ID", () => RS.copy(u.id, "User ID copied"), "xs"),
          RS.iconButton("link", "Copy profile link", () => RS.copy(`https://www.roblox.com/users/${u.id}/profile`, "Profile link copied"), "xs")))
    );
    pieces.push(
      RS.tiles([
        ["Account age", RS.age(u.created), `Joined ${RS.date(u.created)}`],
        ["User ID", String(u.id)],
        inline ? null : ["Friends", RS.fmt(counts[0])],
        inline ? null : ["Followers", RS.short(counts[1]), RS.fmt(counts[1])],
        inline ? null : ["Following", RS.short(counts[2]), RS.fmt(counts[2])],
        ["Past names", String(names.length)],
        premium ? ["Premium", "Yes"] : null,
      ])
    );
    if (names.length) {
      pieces.push(el("div", { class: "chips" }, el("span", { class: "muted", text: "Was:" }), names.slice(0, 20).map((n) => el("button", { class: "chip", title: "Copy", onclick: () => RS.copy(n, `Copied ${n}`) }, n))));
    }
    body.replaceChildren(...pieces);
  };

  const valueLoader = (id) => async (body, ctx) => {
    const c = await RS.collectibles(id);
    if (!c) {
      body.replaceChildren(RS.empty("This player's inventory is private."));
      return;
    }
    const { items, rap, capped } = c;
    if (!items.length) {
      body.replaceChildren(RS.empty("No limited items."));
      return;
    }
    const top = [...items].sort((a, b) => (b.recentAveragePrice || 0) - (a.recentAveragePrice || 0));
    ctx.setTitle(`Limiteds · ${items.length}${capped ? "+" : ""}`);
    const grid = el("div", { class: "hscroll" });
    const jobs = [];
    for (const x of top.slice(0, 12)) {
      const img = el("img", { alt: "" });
      jobs.push([x.assetId, img]);
      grid.append(el("a", { class: "gi", href: `/catalog/${x.assetId}`, title: x.name }, img, el("div", { class: "n", text: x.name }), el("div", { class: "p", text: `R$ ${RS.short(x.recentAveragePrice)}` })));
    }
    body.replaceChildren(
      RS.tiles([
        ["Total RAP", `R$ ${RS.short(rap)}`, `R$ ${RS.fmt(rap)}`],
        ["Limiteds", `${items.length}${capped ? "+" : ""}`],
        ["Best item", `R$ ${RS.short(top[0]?.recentAveragePrice)}`, top[0]?.name],
        ["Avg item", `R$ ${RS.short(Math.round(rap / items.length))}`],
      ]),
      grid,
      el("div", { class: "muted", text: "RAP = Roblox's recent average resale price." })
    );
    RS.fillThumbs("asset", jobs, "150x150");
  };

  const groupsLoader = (id) => async (body, ctx) => {
    const d = await RS.getJson(`https://groups.roblox.com/v1/users/${id}/groups/roles`);
    const groups = (d.data || []).sort((a, b) => (b.group?.memberCount || 0) - (a.group?.memberCount || 0));
    ctx.setTitle(`Communities · ${groups.length}`);
    if (!groups.length) {
      body.replaceChildren(RS.empty("Not in any communities."));
      return;
    }
    let shown = 12;
    const grid = el("div", { class: "grid" });
    const more = el("div");
    const owned = groups.filter((x) => String(x.group?.owner?.userId) === String(id));
    function draw() {
      grid.replaceChildren();
      const jobs = [];
      for (const x of groups.slice(0, shown)) {
        const img = el("img", { alt: "" });
        jobs.push([x.group.id, img]);
        const own = String(x.group.owner?.userId) === String(id);
        grid.append(el("a", { class: "gi", href: `/communities/${x.group.id}`, title: `${x.group.name} · ${RS.fmt(x.group.memberCount)} members` },
          img,
          el("div", { class: "n", text: `${x.group.name}${x.group.hasVerifiedBadge ? " ✓" : ""}` }),
          el("div", { class: own ? "p" : "muted", text: own ? "Owner" : x.role?.name ?? "Member" })));
      }
      more.replaceChildren(groups.length > shown ? RS.button(`Show all ${groups.length}`, () => { shown = groups.length; draw(); }, { variant: "ghost", small: true }) : "");
      RS.fillThumbs("group", jobs);
    }
    body.replaceChildren(
      el("div", { class: "muted", text: `${groups.length} communities · owns ${owned.length} · biggest: ${groups[0].group.name} (${RS.short(groups[0].group.memberCount)} members)` }),
      grid, more);
    draw();
  };

  const gamesLoader = (id) => async (body, ctx) => {
    const d = await RS.getJson(`https://games.roblox.com/v2/users/${id}/games?accessFilter=Public&limit=50&sortOrder=Desc`);
    const games = (d.data || []).sort((a, b) => (b.placeVisits || 0) - (a.placeVisits || 0));
    ctx.setTitle(`Experiences made · ${games.length}`);
    if (!games.length) {
      body.replaceChildren(RS.empty("No public experiences."));
      return;
    }
    const total = games.reduce((a, g) => a + (g.placeVisits || 0), 0);
    const list = el("div", { class: "list" });
    const jobs = [];
    for (const g of games.slice(0, 10)) {
      const img = el("img", { class: "th", alt: "" });
      jobs.push([g.id, img]);
      list.append(RS.li({ img, href: `/games/${g.rootPlace?.id}`, title: g.name, sub: `${RS.short(g.placeVisits)} visits · updated ${RS.ago(g.updated)}`,
        right: g.rootPlace?.id ? RS.iconButton("play", "Play", (e) => { e.preventDefault(); e.stopPropagation(); RS.join(g.rootPlace.id); }, "xs") : null }));
    }
    body.replaceChildren(RS.tiles([["Experiences", String(games.length)], ["Total visits", RS.short(total), RS.fmt(total)]]), list);
    RS.fillThumbs("game", jobs);
  };

  // Friends you and this player share.
  const mutualLoader = (id) => async (body, ctx) => {
    const me = RS.myId();
    if (!me) {
      body.replaceChildren(RS.empty("Log in to see mutual friends."));
      return;
    }
    const [mine, theirs] = await Promise.all([RS.friendIds(me), RS.friendIds(id)]);
    const set = new Set(mine);
    const both = theirs.filter((x) => set.has(x));
    ctx.setTitle(`Mutual friends · ${both.length}`);
    if (!both.length) {
      body.replaceChildren(RS.empty("No mutual friends."));
      return;
    }
    const shown = both.slice(0, 40);
    const users = await RS.users(shown);
    const grid = el("div", { class: "hscroll" });
    const jobs = [];
    for (const uid of shown) {
      const u = users.get(String(uid)) || { name: `User ${uid}` };
      const img = el("img", { alt: "", style: "border-radius:50%" });
      jobs.push([uid, img]);
      grid.append(el("a", { class: "gi", href: `/users/${uid}/profile`, title: `@${u.name}` }, img, el("div", { class: "n", text: u.displayName || u.name })));
    }
    body.replaceChildren(grid, both.length > shown.length ? el("div", { class: "muted", text: `Showing ${shown.length} of ${both.length}.` }) : null);
    RS.fillThumbs("user", jobs, "150x150");
  };

  // What the player is wearing, with what it would cost to buy today.
  const avatarLoader = (id) => async (body, ctx) => {
    const d = await RS.getJson(`https://avatar.roblox.com/v1/users/${id}/avatar`);
    const assets = d.assets || [];
    ctx.setTitle(`Wearing · ${assets.length}`);
    const grid = el("div", { class: "grid" });
    const jobs = [];
    for (const a of assets) {
      const img = el("img", { alt: "" });
      jobs.push([a.id, img]);
      grid.append(el("a", { class: "gi", href: `/catalog/${a.id}`, title: a.name }, img, el("div", { class: "n", text: a.name }), el("div", { class: "muted", text: a.assetType?.name || "" })));
    }
    const cost = el("div");
    body.replaceChildren(cost,
      el("div", { class: "row" },
        el("span", { class: "chip", text: d.playerAvatarType || "Avatar" }),
        (d.emotes || []).length ? el("span", { class: "chip", text: `${d.emotes.length} emotes equipped` }) : null,
        assets.length ? el("button", { class: "chip", title: "Copy every item ID, one per line", onclick: () => RS.copy(assets.map((a) => a.id).join("\n"), `${assets.length} item IDs copied`) }, RS.icon("copy"), "Copy item IDs") : null,
        el("a", { class: "chip", href: "#", title: "Open a big picture of this avatar", onclick: async (e) => {
          e.preventDefault();
          const m = await RS.thumbs("avatar", [id], "720x720");
          if (m.get(String(id))) window.open(m.get(String(id)), "_blank", "noopener");
          else RS.toast("Avatar picture isn't ready yet");
        } }, RS.icon("external"), "Full-size avatar")),
      assets.length ? grid : RS.empty("Wearing nothing special."));
    RS.fillThumbs("asset", jobs);
    if (!assets.length) return;
    try {
      const det = await RS.postJson("https://catalog.roblox.com/v1/catalog/items/details", { items: assets.map((a) => ({ itemType: "Asset", id: a.id })) });
      let total = 0;
      let off = 0;
      let free = 0;
      for (const x of det.data || []) {
        const p = x.lowestPrice > 0 ? x.lowestPrice : x.price;
        if (typeof p === "number" && p > 0) total += p;
        else if (p === 0 && !x.isOffSale && x.priceStatus !== "Off Sale") free++;
        else off++;
      }
      cost.replaceChildren(RS.tiles([
        ["Outfit cost now", `R$ ${RS.short(total)}`, `R$ ${RS.fmt(total)}`],
        ["Free items", String(free)],
        ["Off sale", String(off)],
      ]));
    } catch {
      cost.replaceChildren(el("div", { class: "muted", text: "Couldn't price the outfit (prices need you logged in)." }));
    }
  };

  // ------------------------------------------------------------------ on-page

  // A slim row of Roblox-style chips: status (+ Join), age, ID, past names, RAP, premium, and a few icon actions.
  function buildStrip(container, id) {
    const left = el("div", { class: "strip-l" }, el("span", { class: "chip", text: "…" }));
    const right = el("div", { class: "strip-r" });
    container.append(el("div", { class: "strip" }, left, right));
    RS.userData(id).then(({ u, p, names, premium }) => {
      const user = { id: u.id, name: u.name, displayName: u.displayName };
      const chips = [];
      if (!isMe(id) || (p && p.userPresenceType === 2)) chips.push(...statusBits(p, id));
      chips.push(el("span", { class: "chip", title: `Joined ${RS.date(u.created)}` }, RS.icon("clock"), `${RS.age(u.created)} old`));
      chips.push(el("button", { class: "chip", title: "Copy user ID", onclick: () => RS.copy(u.id, "User ID copied") }, RS.icon("copy"), `ID ${u.id}`));
      if (names.length) chips.push(el("button", { class: "chip", title: `Was: ${names.join(", ")}\n(click to copy)`, onclick: () => RS.copy(names.join(", "), "Past names copied") }, `${names.length} past name${names.length > 1 ? "s" : ""}`));
      if (premium) chips.push(el("span", { class: "chip", text: "Premium" }));
      if (u.isBanned) chips.push(el("span", { class: "pill bad", text: "Banned" }));
      const rapChip = el("span", { class: "chip", hidden: true });
      chips.push(rapChip);
      left.replaceChildren(...chips);
      RS.collectibles(id).then((c) => {
        if (!c?.items.length) return;
        rapChip.replaceChildren(RS.icon("gem"), `RAP R$ ${RS.short(c.rap)}`);
        rapChip.title = `${c.items.length}${c.capped ? "+" : ""} limiteds · R$ ${RS.fmt(c.rap)}`;
        rapChip.hidden = false;
      }).catch(() => {});
      right.replaceChildren(
        isMe(id) ? null : RS.starButton(user),
        RS.iconButton("link", "Copy profile link", () => RS.copy(`https://www.roblox.com/users/${u.id}/profile`, "Profile link copied"), "xs"));
    }).catch((err) => left.replaceChildren(el("span", { class: "muted", text: err.message })));
  }

  // One section, one tab open at a time. Each tab loads the first time it's opened; the last tab is remembered.
  function buildInsights(container, id) {
    const tabs = [
      ["limiteds", "Limiteds", valueLoader(id)],
      ["groups", "Communities", groupsLoader(id)],
      ["games", "Experiences", gamesLoader(id)],
      RS.settings.mutualFriends ? ["wearing", "Wearing", avatarLoader(id)] : null,
      RS.settings.mutualFriends && RS.myId() && !isMe(id) ? ["mutual", "Mutual friends", mutualLoader(id)] : null,
    ].filter(Boolean);
    let current = tabs.some((t) => t[0] === RS.collapsed.profileTab) ? RS.collapsed.profileTab : "limiteds";
    const seg = el("div", { class: "seg" });
    const view = el("div", { class: "card-body" });
    const panes = new Map();
    const buttons = new Map();

    const open = (key) => {
      current = key;
      RS.collapsed.profileTab = key;
      RS.local.set("rs_collapsed", RS.collapsed);
      for (const [k, b] of buttons) b.classList.toggle("on", k === key);
      if (!panes.has(key)) {
        const [, label, loader] = tabs.find((t) => t[0] === key);
        const pane = el("div", { class: "card-body" });
        // Same null-skipping as RS.card bodies.
        const clean = (kids) => kids.flat(Infinity).filter((k) => k != null && k !== false);
        const nativeReplace = pane.replaceChildren.bind(pane);
        pane.replaceChildren = (...kids) => nativeReplace(...clean(kids));
        const run = async () => {
          pane.replaceChildren(RS.skeleton(3));
          try {
            await loader(pane, { setTitle: (t) => (buttons.get(key).textContent = t.replace(/^Experiences made/, "Experiences")), extra: el("div"), reload: run });
          } catch (err) {
            pane.replaceChildren(el("div", { class: "error" }, el("span", { text: err?.message || String(err) }), RS.button("Retry", run, { variant: "ghost", small: true, icon: "refresh" })));
          }
          buttons.get(key).dataset.loaded = label;
        };
        panes.set(key, pane);
        run();
      }
      view.replaceChildren(panes.get(key));
    };

    for (const [key, label] of tabs) {
      const b = el("button", { text: label, onclick: () => open(key) });
      buttons.set(key, b);
      seg.append(b);
    }
    const section = el("section", { class: "card insights" }, el("div", { class: "card-head static" }, el("h3", { text: "Insights" }), seg), view);
    container.append(section);
    // Load only once the section scrolls into view.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        open(current);
      }
    });
    io.observe(section);
    for (const [k, b] of buttons) b.classList.toggle("on", k === current);
  }

  function addInline(page) {
    const id = page.id;
    const anchor = () => document.querySelector(".profile-platform-container .profile-header-overlay") || document.getElementById("user-profile-header-bg");

    RS.inline("profile-bar", { find: anchor, where: "afterend", tight: true, build: (c) => buildStrip(c, id) });
    RS.inline("profile-insights", { find: () => document.querySelector('[data-rs="profile-bar"]'), where: "afterend", build: (c) => buildInsights(c, id) });
  }

  RS.features.push({
    types: ["user"],
    setting: "inlineProfile",
    inline: addInline,
    panel: (page) => [
      RS.card("user-overview", "Player", overviewLoader(page.id), { icon: "user", skeleton: 5 }),
      RS.card("user-value", "Limiteds", valueLoader(page.id), { icon: "gem", startCollapsed: true }),
      RS.card("user-groups", "Communities", groupsLoader(page.id), { icon: "users", startCollapsed: true }),
      RS.card("user-games", "Experiences made", gamesLoader(page.id), { icon: "compass", startCollapsed: true }),
      RS.myId() && RS.myId() !== String(page.id) ? RS.card("user-mutual", "Mutual friends", mutualLoader(page.id), { icon: "users", startCollapsed: true }) : null,
      RS.card("user-avatar", "Wearing", avatarLoader(page.id), { icon: "user", startCollapsed: true }),
    ],
  });
})();
