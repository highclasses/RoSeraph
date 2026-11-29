// RoSeraph: community pages, the home page, and shared "saved games" / "starred friends" widgets.
(() => {
  "use strict";
  const { el } = RS;

  // ------------------------------------------------------------------ communities

  // Every experience a community owns. accessFilter=All also returns private ones, which Roblox's page leaves out.
  const groupGames = async (id, filter, pages = 5) => {
    const out = [];
    let cursor = "";
    for (let i = 0; i < pages; i++) {
      const d = await RS.getJson(`https://games.roblox.com/v2/groups/${id}/gamesV2?accessFilter=${filter}&limit=100&sortOrder=Desc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      out.push(...(d.data || []));
      cursor = d.nextPageCursor;
      if (!cursor) break;
    }
    return { list: out, more: !!cursor };
  };

  // Private experiences: in "All" but not in "Public".
  RS.hiddenGroupGames = async (id) => {
    const [all, pub] = await Promise.all([groupGames(id, "All"), groupGames(id, "Public")]);
    const isPublic = new Set(pub.list.map((x) => String(x.id)));
    return { all: all.list, pub: pub.list, hidden: all.list.filter((x) => !isPublic.has(String(x.id))), more: all.more };
  };

  const hiddenRow = (list) => {
    const row = el("div", { class: "hscroll" });
    const jobs = [];
    for (const x of list) {
      const img = el("img", { alt: "" });
      jobs.push([x.id, img]);
      row.append(el("a", { class: "gi off", href: x.rootPlace?.id ? `/games/${x.rootPlace.id}` : null, title: `${x.name}\nUniverse ${x.id}${x.rootPlace?.id ? ` · place ${x.rootPlace.id}` : ""}\nMade ${RS.date(x.created)} · updated ${RS.ago(x.updated)}\nNot public: you can't join unless the owner lets you` },
        img, el("div", { class: "n", text: x.name }), el("div", { class: "p", text: `${RS.short(x.placeVisits || 0)} visits` }), el("div", { class: "k", text: `Updated ${RS.ago(x.updated)}` })));
    }
    RS.fillThumbs("game", jobs);
    return row;
  };

  // Its own card for the community page, under the insights.
  RS.hiddenGamesLoader = (id) => async (body, ctx) => {
    const { hidden, more } = await RS.hiddenGroupGames(id);
    ctx.setTitle(`Private experiences · ${hidden.length}${more ? "+" : ""}`);
    if (!hidden.length) {
      body.replaceChildren(RS.empty("This community has no private experiences."));
      return;
    }
    let sort = "updated";
    const box = el("div");
    const draw = () => {
      const list = [...hidden].sort(sort === "visits" ? (a, b) => (b.placeVisits || 0) - (a.placeVisits || 0) : (a, b) => Date.parse(b[sort]) - Date.parse(a[sort]));
      box.replaceChildren(hiddenRow(list.slice(0, 100)));
    };
    draw();
    body.replaceChildren(
      RS.seg([["updated", "Recently updated"], ["created", "Newest"], ["visits", "Most visited"]], sort, (v) => { sort = v; draw(); }),
      box,
      el("div", { class: "muted", text: `Experiences this community owns that aren't public, so Roblox's page doesn't show them. You can see names and visits, but can't join unless the owner lets you.${hidden.length > 100 ? ` Showing 100 of ${hidden.length}.` : ""}` })
    );
  };

  const groupLoader = (id, { inline = false } = {}) => async (body) => {
    const me = RS.myId();
    const [g, games, icons, mine] = await Promise.all([
      RS.getJson(`https://groups.roblox.com/v1/groups/${id}`),
      RS.hiddenGroupGames(id).catch(() => ({ all: [], pub: [], hidden: [] })),
      inline ? Promise.resolve(new Map()) : RS.thumbs("group", [id]),
      // Your rank here, if you're in it.
      me ? RS.getJson(`https://groups.roblox.com/v1/users/${me}/groups/roles`, { tries: 1 }).then((x) => (x.data || []).find((r) => String(r.group?.id) === String(id)) || false).catch(() => null) : Promise.resolve(null),
    ]);
    // Members per role, top rank first (the Guest role has nobody in it).
    const roles = await RS.getJson(`https://groups.roblox.com/v1/groups/${id}/roles`).then((x) => (x.roles || []).filter((r) => r.rank > 0).sort((a, b) => b.rank - a.rank)).catch(() => []);
    const list = [...games.pub].sort((a, b) => (b.placeVisits || 0) - (a.placeVisits || 0));
    const visits = list.reduce((a, x) => a + (x.placeVisits || 0), 0);
    const hidden = games.hidden;
    const row = el("div", { class: "hscroll" });
    const jobs = [];
    for (const x of list.slice(0, 15)) {
      const img = el("img", { alt: "" });
      jobs.push([x.id, img]);
      row.append(el("a", { class: "gi", href: `/games/${x.rootPlace?.id}`, title: x.name }, img, el("div", { class: "n", text: x.name }), el("div", { class: "p", text: `${RS.short(x.placeVisits)} visits` }),
        x.rootPlace?.id ? RS.button("Play", (e) => { e.preventDefault(); e.stopPropagation(); RS.join(x.rootPlace.id); }, { small: true, icon: "play", variant: "green" }) : null));
    }
    body.replaceChildren(
      inline ? null : el("div", { class: "hero" }, el("img", { class: "hero-img", src: icons.get(String(id)) || null, alt: "" }), el("div", { class: "hero-main" }, el("h2", { text: `${g.name}${g.hasVerifiedBadge ? " ✓" : ""}` }), el("div", { class: "sub", text: g.owner ? `Owned by @${g.owner.username}` : "No owner" }))),
      RS.tiles([
        ["Members", RS.short(g.memberCount), RS.fmt(g.memberCount)],
        ["Experiences", String(list.length), "Public ones"],
        hidden.length ? ["Private", String(hidden.length), "Experiences Roblox's page doesn't show"] : null,
        ["Total visits", RS.short(visits), RS.fmt(visits)],
        ["Joining", g.publicEntryAllowed ? "Open" : "Approval", null, g.publicEntryAllowed ? "good" : "warn"],
        mine === null ? null : ["Your role", mine ? mine.role?.name ?? "Member" : "Not a member", mine ? `Rank ${mine.role?.rank ?? "?"}` : null],
      ]),
      roles.length ? el("h4", { text: "Roles" }) : null,
      roles.length ? el("div", { class: "chips" }, roles.map((r) => el("span", { class: "chip", title: `Rank ${r.rank}` }, `${r.name} · ${RS.short(r.memberCount)}`))) : null,
      g.shout?.body ? el("div", { class: "note" }, el("b", { text: `📣 ${g.shout.poster?.username ?? "Shout"}: ` }), g.shout.body, el("div", { class: "muted", text: RS.ago(g.shout.updated) })) : null,
      el("div", { class: "chips" },
        el("button", { class: "chip", onclick: () => RS.copy(id, "Community ID copied") }, RS.icon("copy"), `Community ${id}`),
        g.owner ? el("a", { class: "chip", href: `/users/${g.owner.userId}/profile` }, RS.icon("user"), `Owner: ${g.owner.displayName || g.owner.username}`) : null),
      list.length ? el("h4", { text: "Their experiences (most visited first)" }) : null,
      list.length ? row : null,
      inline || !hidden.length ? null : el("h4", { text: `Private experiences (${hidden.length})` }),
      inline || !hidden.length ? null : hiddenRow([...hidden].sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated)).slice(0, 30))
    );
    RS.fillThumbs("game", jobs);
  };

  RS.features.push({
    types: ["group"],
    setting: "inlineGroup",
    inline: (page) => {
      RS.inline("group-info", {
        find: () => {
          const inner = document.querySelector(".group-details > .ng-scope, .group-details > div");
          return inner?.firstElementChild || document.querySelector(".group-details");
        },
        where: "afterend",
        build: (c) => {
          RS.inlineCard(c, "group-info", "Community insights", groupLoader(page.id, { inline: true }), { icon: "users", skeleton: 4 });
          if (RS.settings.groupHiddenGames !== false) RS.inlineCard(c, "group-hidden", "Private experiences", RS.hiddenGamesLoader(page.id), { icon: "lock", lazy: true, skeleton: 2 });
        },
      });
    },
    panel: (page) => [RS.card("group-panel", "Community", groupLoader(page.id), { icon: "users", skeleton: 6 })],
  });

  // ------------------------------------------------------------------ saved games (pins / recent)

  RS.savedGamesLoader = (kind, { compact = false } = {}) => async (body, ctx) => {
    const games = kind === "pins" ? await RS.getPins() : await RS.getRecent();
    if (!games.length) {
      body.replaceChildren(RS.empty(kind === "pins" ? "No pinned games yet. Press Pin on any game page." : "Games you visit will show up here."));
      return;
    }
    // Fill in missing universe IDs (needed for icons), a few at a time.
    for (const g of games.filter((x) => !x.universeId).slice(0, 10)) {
      try { g.universeId = await RS.universeFor(g.placeId); } catch { /* skip */ }
    }
    const icons = await RS.thumbs("game", games.map((g) => g.universeId).filter(Boolean));
    const wrap = el("div", { class: compact ? "hscroll" : "list" });
    for (const g of games) {
      const icon = g.universeId ? icons.get(String(g.universeId)) : null;
      const play = RS.button(compact ? "Play" : "", (e) => { e.preventDefault(); e.stopPropagation(); RS.join(g.placeId); }, { small: true, icon: "play", variant: "green", title: "Play" });
      if (compact) {
        wrap.append(el("a", { class: "gi", href: `/games/${g.placeId}`, title: g.name }, el("img", { src: icon, alt: "" }), el("div", { class: "n", text: g.name }), play));
      } else {
        const remove = RS.iconButton(kind === "pins" ? "x" : "trash", kind === "pins" ? "Unpin" : "Remove", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (kind === "pins") await RS.togglePin(g);
          else await RS.local.set("rs_recent", (await RS.getRecent()).filter((x) => String(x.placeId) !== String(g.placeId)));
          ctx.reload();
        }, "xs");
        wrap.append(RS.li({ img: el("img", { class: "th", src: icon, alt: "" }), href: `/games/${g.placeId}`, title: g.name, sub: g.at ? `Visited ${RS.ago(new Date(g.at).toISOString())}` : `Place ${g.placeId}`, right: el("div", { class: "row tight" }, remove, play) }));
      }
    }
    if (kind === "recent" && !compact) {
      ctx.extra.append(RS.iconButton("trash", "Clear history", async () => { await RS.local.set("rs_recent", []); ctx.reload(); RS.toast("History cleared"); }, "xs"));
    }
    body.replaceChildren(wrap);
  };

  // ------------------------------------------------------------------ starred friends (live status)

  RS.starredLoader = ({ compact = false } = {}) => async (body, ctx) => {
    const watch = await RS.getWatch();
    if (!watch.length) {
      body.replaceChildren(RS.empty("Star players (on their profile or in Friends) to track them here and get alerts."));
      return;
    }
    const ids = watch.map((w) => String(w.id));
    const [pres, heads] = await Promise.all([RS.myId() ? RS.presence(ids).catch(() => new Map()) : Promise.resolve(new Map()), RS.thumbs("user", ids)]);
    const rank = (p) => ({ 2: 0, 3: 1, 1: 2 }[p?.userPresenceType] ?? 3);
    const people = watch.map((w) => ({ ...w, p: pres.get(String(w.id)) })).sort((a, b) => rank(a.p) - rank(b.p));
    const list = el("div", { class: "list" });
    for (const w of compact ? people.filter((x) => rank(x.p) < 3).slice(0, 8) : people) {
      const t = w.p?.userPresenceType ?? 0;
      const join = t === 2 && w.p.placeId && w.p.gameId ? RS.button("Join", (e) => { e.preventDefault(); e.stopPropagation(); RS.join(w.p.placeId, w.p.gameId); }, { small: true, variant: "green" }) : null;
      const unstar = compact ? null : RS.iconButton("star", "Unstar", async (e) => { e.preventDefault(); e.stopPropagation(); await RS.toggleWatch(w); ctx.reload(); }, "xs starred");
      list.append(RS.li({
        img: el("div", { class: `av ${RS.PRESENCE[t]?.[1] || "off"}` }, el("img", { class: "th round", src: heads.get(String(w.id)) || null, alt: "" })),
        href: `/users/${w.id}/profile`,
        title: w.displayName || w.name,
        sub: t === 2 ? `Playing ${w.p.lastLocation || "something"}` : t === 3 ? "In Studio" : t === 1 ? "Online" : `@${w.name}`,
        right: el("div", { class: "row tight" }, unstar, join),
      }));
    }
    if (!list.childElementCount) list.append(RS.empty("None of your starred players are online."));
    body.replaceChildren(RS.myId() ? null : el("div", { class: "note", text: "Log in to Roblox to see live status." }), list);
  };

  // ------------------------------------------------------------------ home page

  RS.features.push({
    types: ["home"],
    setting: "inlineHome",
    inline: () => {
      RS.inline("home-saved", {
        find: () => document.querySelector("#HomeContainer, .home-container, #home-page-container, [data-testid='home-page-container']"),
        where: "afterbegin",
        build: (c) => {
          const wrap = el("div", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:12px;align-items:start" });
          c.append(wrap);
          RS.inlineCard(wrap, "home-pins", "Pinned games", RS.savedGamesLoader("pins", { compact: true }), { icon: "bookmark" });
          RS.inlineCard(wrap, "home-recent", "Jump back in", RS.savedGamesLoader("recent", { compact: true }), { icon: "clock" });
          RS.inlineCard(wrap, "home-starred", "Starred players online", RS.starredLoader({ compact: true }), { icon: "star" });
        },
      });
    },
    panel: () => homePanel(),
  });

  function homePanel() {
    return [
      RS.card("home-pins", "Pinned games", RS.savedGamesLoader("pins", { compact: true }), { icon: "bookmark" }),
      RS.card("home-recent", "Jump back in", RS.savedGamesLoader("recent", { compact: true }), { icon: "clock" }),
      RS.card("home-starred", "Starred players online", RS.starredLoader({ compact: true }), { icon: "star" }),
    ];
  }

  // Any other Roblox page: same quick overview.
  RS.features.push({ types: ["other"], panel: () => homePanel() });
})();
