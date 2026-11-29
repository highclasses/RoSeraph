// RoSeraph: more tools.
//  - Badge progress on game pages ("Your badges 12 / 40") and an "Earned" tag on each badge you own
//  - Friend request checker: account age and mutual friends for every request, accept / decline, decline in bulk
//  - Remove friends in bulk (pick who, confirm, it unfriends them one by one and can be stopped)
//  - Export your transactions (purchases, sales, Robux bought...) to a CSV file
//  - Ctrl+K quick switcher: jump to pinned / recent games, starred players, search, or run a command
(() => {
  "use strict";
  const { el } = RS;

  const style = el("style", { id: "roseraph-more" });
  style.textContent = `
    .rs-badge-own { display: inline-block; margin: 4px 0 0; padding: 2px 8px; border-radius: 999px; background: rgba(0, 166, 80, .14); color: #00a650;
      font: 600 12px/1.4 "Builder Sans", "Segoe UI", system-ui, sans-serif; white-space: nowrap; }
    .rs-fr-info { display: block; margin-top: 2px; font: 600 12px/1.35 "Builder Sans", "Segoe UI", system-ui, sans-serif; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rs-fr-info.rs-new { color: #d86868; opacity: 1; }
  `;
  (document.head || document.documentElement).append(style);

  // ------------------------------------------------------------------ badge progress

  const badgeCache = new Map();
  RS.badgeProgress = (placeId) => {
    placeId = String(placeId);
    if (!badgeCache.has(placeId)) {
      badgeCache.set(placeId, (async () => {
        const uni = await RS.universeFor(placeId);
        const all = [];
        let cursor = "";
        for (let i = 0; i < 5; i++) {
          const d = await RS.getJson(`https://badges.roblox.com/v1/universes/${uni}/badges?limit=100&sortOrder=Asc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
          all.push(...(d.data || []));
          cursor = d.nextPageCursor;
          if (!cursor) break;
        }
        const owned = new Map();
        const me = RS.myId();
        if (me) {
          for (const part of RS.chunk(all.map((b) => b.id), 100)) {
            const d = await RS.getJson(`https://badges.roblox.com/v1/users/${me}/badges/awarded-dates?badgeIds=${part.join(",")}`).catch(() => null);
            for (const x of d?.data || []) owned.set(String(x.badgeId), x.awardedDate);
          }
        }
        return { all, owned };
      })().catch((err) => {
        badgeCache.delete(placeId);
        throw err;
      }));
    }
    return badgeCache.get(placeId);
  };

  function gameBadges(page) {
    if (!RS.myId()) return;
    const value = el("p", { class: "text-lead font-caption-body", text: "…" });
    const li = el("li", { class: "game-stat", title: "Added by RoSeraph" }, el("p", { class: "text-label text-overflow font-caption-header", text: "Your badges" }), value);
    RS.inline("game-stat-badges", { find: "ul.game-stat-container", where: "beforeend", native: true, build: () => li });
    RS.badgeProgress(page.id).then(({ all, owned }) => {
      if (!all.length) return li.remove();
      value.textContent = `${owned.size} / ${all.length} (${Math.round((owned.size / all.length) * 100)}%)`;
      if (owned.size === all.length) value.style.color = "#00a650";
      // Tag each badge you own in Roblox's badge list.
      const tag = () => {
        if (RS.page().type !== "game") return;
        for (const a of document.querySelectorAll('.game-badges-list a[href*="/badges/"], #game-badges a[href*="/badges/"]')) {
          const id = a.getAttribute("href").match(/\/badges\/(\d+)/)?.[1];
          const row = a.closest("li, .badge-row, .stack-row") || a.parentElement;
          if (!id || !row || row.dataset.rsBadge) continue;
          row.dataset.rsBadge = "1";
          const got = owned.get(id);
          if (!got) continue;
          const holder = row.querySelector(".badge-content, .badge-data-container, .badge-name")?.parentElement || row;
          holder.append(el("span", { class: "rs-badge-own", title: `You earned this on ${RS.date(got)}`, text: `✓ Earned ${RS.date(got)}` }));
        }
      };
      tag();
      setInterval(tag, 2000);
    }).catch(() => li.remove());
  }

  // ------------------------------------------------------------------ friend requests

  const NEW_DAYS = 30;
  const days = (iso) => (Date.now() - new Date(iso)) / 86400000;
  let requestCache = null;
  const loadRequests = async () => {
    const out = [];
    let cursor = "";
    for (let i = 0; i < 5; i++) {
      const d = await RS.getJson(`https://friends.roblox.com/v1/my/friends/requests?limit=100&sortOrder=Desc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      out.push(...(d.data || []));
      cursor = d.nextPageCursor;
      if (!cursor) break;
    }
    requestCache = new Map(out.map((r) => [String(r.id), r]));
    return out;
  };

  RS.friendRequestsLoader = async (body, ctx) => {
    if (!RS.myId()) return body.replaceChildren(RS.empty("Log in to see your friend requests."));
    const reqs = await loadRequests();
    ctx.setTitle(`Friend requests · ${reqs.length}${reqs.length === 500 ? "+" : ""}`);
    if (!reqs.length) return body.replaceChildren(RS.empty("No friend requests right now."));
    const newCount = reqs.filter((r) => days(r.created) < NEW_DAYS).length;
    const noMutual = reqs.filter((r) => !(r.mutualFriendsList || []).length).length;
    let show = "all";
    let shown = 20;
    const list = el("div", { class: "list" });
    const pick = () => reqs.filter((r) => !r.rsDone && (show === "all" || (show === "new" && days(r.created) < NEW_DAYS) || (show === "nomutual" && !(r.mutualFriendsList || []).length)));

    const act = async (r, accept, row) => {
      try {
        await RS.postJson(`https://friends.roblox.com/v1/users/${r.id}/${accept ? "accept" : "decline"}-friend-request`, {});
        r.rsDone = true;
        row.remove();
        RS.toast(accept ? `You're now friends with ${r.displayName || r.name}` : "Declined");
      } catch (err) {
        RS.toast(err.message);
      }
    };

    function draw() {
      list.replaceChildren();
      const arr = pick();
      const jobs = [];
      for (const r of arr.slice(0, shown)) {
        const img = el("img", { class: "th round", alt: "" });
        jobs.push([r.id, img]);
        const mutual = r.mutualFriendsList || [];
        const fresh = days(r.created) < NEW_DAYS;
        const row = RS.li({
          img,
          href: `/users/${r.id}/profile`,
          title: `${r.displayName || r.name} (@${r.name})`,
          sub: `Account ${RS.age(r.created)} old · ${mutual.length ? `${mutual.length} mutual` : "no mutual friends"} · sent ${RS.ago(r.friendRequest?.sentAt)}`,
          right: el("div", { class: "row", onclick: (e) => e.preventDefault() },
            fresh ? el("span", { class: "pill bad", title: `Account made ${RS.date(r.created)}` }, "New") : null,
            RS.iconButton("x", "Decline", (e) => { e.preventDefault(); act(r, false, row); }, "xs"),
            RS.button("Accept", (e) => { e.preventDefault(); act(r, true, row); }, { small: true, variant: "green" })),
        });
        if (mutual.length) row.title = `Mutual friends: ${mutual.join(", ")}`;
        list.append(row);
      }
      if (arr.length > shown) list.append(RS.button(`Show more (${arr.length - shown} left)`, () => { shown += 20; draw(); }, { variant: "ghost", small: true }));
      if (!arr.length) list.append(RS.empty("Nothing here."));
      RS.fillThumbs("user", jobs);
    }

    // Decline everything in the current filter (after a confirm).
    const bulk = RS.button("Decline these", async () => {
      const arr = pick();
      if (!arr.length) return;
      if (!confirm(`Decline ${arr.length} friend request${arr.length > 1 ? "s" : ""}?`)) return;
      if (show === "all" && arr.length === reqs.length) {
        try {
          await RS.postJson("https://friends.roblox.com/v1/user/friend-requests/decline-all", {});
          reqs.forEach((r) => (r.rsDone = true));
          RS.toast("Declined every request");
        } catch (err) {
          RS.toast(err.message);
        }
        return draw();
      }
      let n = 0;
      for (const r of arr) {
        try {
          await RS.postJson(`https://friends.roblox.com/v1/users/${r.id}/decline-friend-request`, {});
          r.rsDone = true;
          n++;
          bulk.querySelector(".lbl").textContent = `Declining… ${n}/${arr.length}`;
        } catch (err) {
          RS.toast(err.message);
          break;
        }
        await RS.sleep(400);
      }
      bulk.querySelector(".lbl").textContent = "Decline these";
      RS.toast(`Declined ${n}`);
      draw();
    }, { small: true, variant: "ghost", icon: "x" });

    body.replaceChildren(
      RS.tiles([
        ["Requests", RS.fmt(reqs.length)],
        ["New accounts", RS.fmt(newCount), `Made less than ${NEW_DAYS} days ago`, newCount ? "bad" : ""],
        ["No mutuals", RS.fmt(noMutual)],
      ]),
      el("div", { class: "row" }, RS.seg([["all", "All"], ["new", "New accounts"], ["nomutual", "No mutuals"]], show, (v) => { show = v; shown = 20; draw(); }), bulk),
      list
    );
    draw();
  };

  // Account age + mutual friends under each request on Roblox's own Friend Requests page.
  function tagRequestCards() {
    if (!requestCache || !/friend-requests/i.test(location.hash + location.pathname)) return;
    for (const a of document.querySelectorAll('#content a[href*="/users/"][href*="/profile"]')) {
      const id = a.getAttribute("href").match(/\/users\/(\d+)\/profile/)?.[1];
      const r = id && requestCache.get(id);
      if (!r) continue;
      const card = a.closest("li") || a.parentElement;
      if (!card || card.querySelector(".rs-fr-info")) continue;
      const mutual = (r.mutualFriendsList || []).length;
      const fresh = days(r.created) < NEW_DAYS;
      const info = el("span", { class: `rs-fr-info${fresh ? " rs-new" : ""}`, title: "Added by RoSeraph", text: `${fresh ? "New account · " : ""}${RS.age(r.created)} old · ${mutual} mutual` });
      (card.querySelector(".avatar-card-caption, .avatar-name-container, .avatar-card-name")?.parentElement || card).append(info);
    }
  }

  // ------------------------------------------------------------------ remove friends in bulk

  RS.unfriendLoader = async (body, ctx) => {
    const me = RS.myId();
    if (!me) return body.replaceChildren(RS.empty("Log in to manage your friends."));
    const ids = await RS.friendIds(me);
    if (!ids.length) return body.replaceChildren(RS.empty("No friends to remove."));
    const [users, pres, watch] = await Promise.all([RS.users(ids), RS.presence(ids).catch(() => new Map()), RS.getWatch()]);
    const starred = new Set(watch.map((w) => String(w.id)));
    const friends = ids
      .map((id) => ({ id, ...(users.get(id) || { name: "unknown", displayName: "Unknown" }), p: pres.get(id)?.userPresenceType ?? 0 }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
    ctx.setTitle(`Remove friends · ${friends.length}`);

    const picked = new Set();
    let filter = "";
    let show = "all";
    let running = false;
    let stop = false;
    const list = el("div", { class: "list pick-list" });
    const go = RS.button("Unfriend 0", () => run(), { small: true, variant: "danger", icon: "trash" });
    const status = el("div", { class: "muted" });

    const visible = () => friends.filter((f) =>
      !f.rsGone &&
      (!filter || `${f.name} ${f.displayName}`.toLowerCase().includes(filter)) &&
      (show === "all" || (show === "offline" && f.p === 0) || (show === "notstarred" && !starred.has(f.id)) || (show === "picked" && picked.has(f.id))));

    const sync = () => {
      go.querySelector(".lbl").textContent = running ? "Stop" : `Unfriend ${picked.size}`;
      go.disabled = !running && !picked.size;
    };

    function draw() {
      list.replaceChildren();
      const arr = visible();
      const jobs = [];
      for (const f of arr.slice(0, 200)) {
        const img = el("img", { class: "th round", alt: "" });
        jobs.push([f.id, img]);
        const box = el("input", { type: "checkbox", checked: picked.has(f.id), "aria-label": `Pick ${f.displayName}` });
        box.addEventListener("change", () => { box.checked ? picked.add(f.id) : picked.delete(f.id); sync(); });
        list.append(el("label", { class: "li pick" }, box, img,
          el("div", { class: "main" }, el("div", { class: "t", text: f.displayName }), el("div", { class: "s", text: `@${f.name}` })),
          starred.has(f.id) ? el("span", { class: "pill", title: "Starred player" }, "★ Starred") : null,
          f.p ? RS.pill(f.p) : null));
      }
      if (arr.length > 200) list.append(el("div", { class: "muted", text: `${arr.length - 200} more. Search to narrow it down.` }));
      if (!arr.length) list.append(RS.empty("Nobody here."));
      RS.fillThumbs("user", jobs);
      sync();
    }

    async function run() {
      if (running) {
        stop = true;
        return;
      }
      const targets = friends.filter((f) => picked.has(f.id) && !f.rsGone);
      if (!targets.length) return;
      const star = targets.filter((f) => starred.has(f.id)).length;
      const names = targets.slice(0, 5).map((f) => f.displayName).join(", ") + (targets.length > 5 ? ` and ${targets.length - 5} more` : "");
      if (!confirm(`Unfriend ${targets.length} ${targets.length === 1 ? "person" : "people"}?\n\n${names}${star ? `\n\n${star} of them ${star === 1 ? "is" : "are"} starred.` : ""}\n\nThis can't be undone; you'd have to send friend requests again.`)) return;
      running = true;
      stop = false;
      let done = 0;
      sync();
      for (const f of targets) {
        if (stop) break;
        try {
          await RS.postJson(`https://friends.roblox.com/v1/users/${f.id}/unfriend`, {});
          f.rsGone = true;
          picked.delete(f.id);
          done++;
          status.textContent = `Removed ${done} of ${targets.length}…`;
        } catch (err) {
          status.textContent = `Stopped after ${done}: ${err.message}`;
          break;
        }
        await RS.sleep(700); // one at a time so Roblox doesn't rate-limit you
      }
      running = false;
      if (!status.textContent.startsWith("Stopped")) status.textContent = `Removed ${done} friend${done === 1 ? "" : "s"}${stop ? " (stopped)" : ""}.`;
      ctx.setTitle(`Remove friends · ${friends.filter((f) => !f.rsGone).length}`);
      draw();
    }

    const search = RS.input({ placeholder: "Search friends", oninput: (v) => { filter = v.trim().toLowerCase(); draw(); } });
    body.replaceChildren(
      el("style", { text: `.pick { cursor: pointer; } .pick input { width: 16px; height: 16px; margin: 0 2px 0 0; accent-color: #335fff; flex: none; } .pick-list { max-height: 420px; overflow: auto; } .native .btn.danger { background: #d86868; color: #fff; border-color: transparent; } .native .btn.danger:disabled { opacity: .45; cursor: default; }` }),
      search,
      RS.seg([["all", "All"], ["offline", "Offline now"], ["notstarred", "Not starred"], ["picked", "Picked"]], show, (v) => { show = v; draw(); }),
      el("div", { class: "row" },
        RS.button("Pick shown", () => { visible().forEach((f) => picked.add(f.id)); draw(); }, { small: true, variant: "ghost" }),
        RS.button("Clear", () => { picked.clear(); draw(); }, { small: true, variant: "ghost" }),
        go),
      status,
      list
    );
    draw();
  };

  // Friends page: both tools at the top when it's your own friends list.
  function friendsPage() {
    const m = location.pathname.match(/^\/users\/(?:(\d+)\/)?friends/i);
    if (!m || !RS.myId() || (m[1] && m[1] !== RS.myId())) return;
    RS.inline("friends-tools", {
      find: () => document.querySelector("#friends-web-app, .friends-container, .friends-content") || document.querySelector("#content"),
      where: "afterbegin",
      build: (c) => {
        RS.inlineCard(c, "friend-requests", "Friend requests", RS.friendRequestsLoader, { icon: "users", lazy: true, skeleton: 3 });
        RS.inlineCard(c, "unfriend", "Remove friends", RS.unfriendLoader, { icon: "trash", startCollapsed: true, skeleton: 4 });
      },
    });
    setInterval(tagRequestCards, 1500);
  }

  // ------------------------------------------------------------------ transactions export (CSV)

  const TX = [["Purchase", "Purchases"], ["Sale", "Sales"], ["CurrencyPurchase", "Robux bought"], ["PremiumStipend", "Premium"], ["GroupPayout", "Group payouts"]];
  const csvCell = (v) => {
    if (v == null) return "";
    if (typeof v === "number") return String(v);
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // so spreadsheet apps don't run it as a formula
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  RS.exportLoader = async (body) => {
    const me = RS.myId();
    if (!me) return body.replaceChildren(RS.empty("Log in to export your transactions."));
    let kind = "Purchase";
    let running = false;
    let stop = false;
    const status = el("div", { class: "muted", text: "Downloads a .csv you can open in Excel or Google Sheets." });

    async function run() {
      if (running) {
        stop = true;
        return;
      }
      running = true;
      stop = false;
      btn.querySelector(".lbl").textContent = "Stop";
      const rows = [];
      let cursor = "";
      let pricing = "";
      try {
        for (let page = 0; page < 50 && !stop; page++) {
          const url = `https://economy.roblox.com/v2/users/${me}/transactions?transactionType=${kind}&limit=100${pricing}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
          let d;
          try {
            d = await RS.getJson(url);
          } catch (err) {
            if (!pricing && page === 0 && /HTTP 400/.test(err.message)) {
              pricing = "&itemPricingType=PaidAndLimited";
              page--;
              continue;
            }
            throw err;
          }
          rows.push(...(d.data || []));
          status.textContent = `Loaded ${rows.length}…`;
          cursor = d.nextPageCursor;
          if (!cursor) break;
          await RS.sleep(350);
        }
      } catch (err) {
        status.textContent = `Stopped: ${err.message}${rows.length ? ` (saving the ${rows.length} loaded)` : ""}`;
      }
      running = false;
      btn.querySelector(".lbl").textContent = "Download CSV";
      if (!rows.length) {
        if (!status.textContent.startsWith("Stopped")) status.textContent = "Nothing to export.";
        return;
      }
      const head = ["Date", "Type", "Item", "Item type", "Item ID", "Experience", "Experience place ID", "With", "With type", "Robux", "Pending"];
      const lines = [head.join(",")];
      let total = 0;
      for (const t of rows) {
        const amount = t.currency?.amount ?? 0;
        total += amount;
        lines.push([t.created, kind, t.details?.name, t.details?.type, t.details?.id, t.details?.place?.name, t.details?.place?.placeId, t.agent?.name, t.agent?.type, amount, t.isPending ? "yes" : "no"].map(csvCell).join(","));
      }
      const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const a = el("a", { href: URL.createObjectURL(blob), download: `roblox-${kind.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      if (!status.textContent.startsWith("Stopped")) status.textContent = `Saved ${RS.fmt(rows.length)} rows · R$ ${RS.fmt(Math.abs(total))} total.`;
    }

    const btn = RS.button("Download CSV", run, { small: true, icon: "chart" });
    body.replaceChildren(RS.seg(TX, kind, (v) => (kind = v)), el("div", { class: "row" }, btn), status);
  };

  // ------------------------------------------------------------------ Ctrl+K quick switcher

  const QS_CSS = `
    :host { all: initial; }
    .qs-back { position: fixed; inset: 0; z-index: 2147483646; background: rgba(0,0,0,.4); display: flex; align-items: flex-start; justify-content: center; padding-top: 12vh; }
    .qs { width: min(560px, calc(100vw - 32px)); background: var(--surface); color: var(--text); border-radius: 12px; box-shadow: 0 16px 48px rgba(0,0,0,.35); overflow: hidden; }
    .qs .input { margin: 10px; }
    .qs-list { max-height: min(420px, 60vh); overflow: auto; padding: 0 6px 8px; }
    .qs-sec { padding: 8px 8px 4px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
    .qs-item { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 8px; cursor: pointer; }
    .qs-item.on { background: var(--soft); }
    .qs-item .ico { width: 32px; height: 32px; border-radius: 8px; flex: none; display: grid; place-items: center; background: var(--soft); overflow: hidden; }
    .qs-item .ico img { width: 100%; height: 100%; object-fit: cover; }
    .qs-item .ico.round { border-radius: 50%; }
    .qs-item .ico svg { width: 16px; height: 16px; }
    .qs-item .t { font-weight: 600; font-size: 14px; }
    .qs-item .s { font-size: 12px; color: var(--muted); }
    .qs-item .k { margin-left: auto; font-size: 11px; color: var(--muted); }
    .qs-foot { display: flex; gap: 14px; padding: 7px 14px; border-top: 1px solid var(--line); font-size: 11px; color: var(--muted); }
  `;
  let qsHost = null;

  async function openSwitcher() {
    if (qsHost) return closeSwitcher();
    qsHost = el("div", { id: "rs-quick", "data-theme": RS.robloxTheme() });
    const root = qsHost.attachShadow({ mode: "open" });
    const wrap = el("div", { class: "root native" });
    root.append(el("style", { text: RS.CSS + QS_CSS }), wrap);
    const list = el("div", { class: "qs-list", role: "listbox" });
    let items = [];
    let at = 0;
    const [pins, recent, watch] = await Promise.all([RS.getPins(), RS.getRecent(), RS.getWatch()]);
    const page = RS.page();
    const thumbs = new Map();

    const go = (url) => { closeSwitcher(); location.assign(url); };
    const enc = encodeURIComponent;
    function build(q) {
      const ql = q.toLowerCase();
      const out = [];
      const has = (s) => !ql || String(s || "").toLowerCase().includes(ql);
      if (q) {
        if (/^\d{1,19}$/.test(q)) {
          out.push(["Open ID", "compass", `Game with place ID ${q}`, null, () => go(`/games/${q}`)]);
          out.push(["Open ID", "user", `Player with user ID ${q}`, null, () => go(`/users/${q}/profile`)]);
          out.push(["Open ID", "gem", `Item with ID ${q}`, null, () => go(`/catalog/${q}`)]);
        }
        if (/^[A-Za-z0-9_]{3,20}$/.test(q)) {
          out.push(["Search", "user", `Go to @${q}'s profile`, "Exact username", async () => {
            try {
              const d = await RS.postJson("https://users.roblox.com/v1/usernames/users", { usernames: [q], excludeBannedUsers: false });
              const id = d.data?.[0]?.id;
              if (id) go(`/users/${id}/profile`);
              else RS.toast(`No player called ${q}`);
            } catch (err) {
              RS.toast(err.message);
            }
          }]);
        }
        out.push(["Search", "compass", `Search experiences for "${q}"`, null, () => go(`/discover/?Keyword=${enc(q)}`)]);
        out.push(["Search", "users", `Search players for "${q}"`, null, () => go(`/search/users?keyword=${enc(q)}`)]);
        out.push(["Search", "gem", `Search the marketplace for "${q}"`, null, () => go(`/catalog?Keyword=${enc(q)}`)]);
        out.push(["Search", "users", `Search communities for "${q}"`, null, () => go(`/search/communities?keyword=${enc(q)}`)]);
      }
      for (const p of pins.filter((x) => has(x.name)).slice(0, 6)) out.push(["Pinned games", null, p.name, "Pinned", () => go(`/games/${p.placeId}`), ["game", p.universeId]]);
      for (const p of recent.filter((x) => has(x.name) && !pins.some((y) => String(y.placeId) === String(x.placeId))).slice(0, 6)) out.push(["Recent games", null, p.name, p.at ? RS.ago(new Date(p.at).toISOString()) : null, () => go(`/games/${p.placeId}`), ["game", p.universeId]]);
      for (const w of watch.filter((x) => has(`${x.name} ${x.displayName}`)).slice(0, 6)) out.push(["Starred players", null, w.displayName || w.name, `@${w.name}`, () => go(`/users/${w.id}/profile`), ["user", w.id]]);
      const cmds = [
        page.type === "game" ? ["Smallest server", "zap", () => { closeSwitcher(); RS.quickJoin(page.id, "smallest"); }] : null,
        page.type === "game" ? ["Server hop", "refresh", () => { closeSwitcher(); RS.serverHop(page.id); }] : null,
        ["Open RoSeraph", "compass", () => { closeSwitcher(); RS.toggle(true); }],
        [`Turn streamer mode ${RS.settings.streamerMode ? "off" : "on"}`, "zap", () => { closeSwitcher(); chrome.storage.sync.set({ streamerMode: !RS.settings.streamerMode }); }],
        ["Home", "home", () => go("/home")],
        ["Friends", "users", () => go("/users/friends")],
        ["Friend requests", "users", () => go("/users/friends#!/friend-requests")],
        ["Trades", "chart", () => go("/trades")],
        ["Avatar editor", "user", () => go("/my/avatar")],
        ["Transactions", "chart", () => go("/transactions")],
        ["Roblox settings", "sliders", () => go("/my/account")],
      ].filter(Boolean);
      for (const [t, icon, run] of cmds.filter(([t]) => has(t)).slice(0, q ? 4 : 11)) out.push(["Commands", icon, t, null, run]);
      return out;
    }

    function draw(q) {
      items = build(q.trim());
      at = Math.min(at, Math.max(0, items.length - 1));
      list.replaceChildren();
      let sec = null;
      const want = { game: [], user: [] };
      items.forEach(([section, icon, title, sub, , thumb], i) => {
        if (section !== sec) {
          sec = section;
          list.append(el("div", { class: "qs-sec", text: section }));
        }
        const ico = el("span", { class: `ico${thumb?.[0] === "user" ? " round" : ""}` });
        if (thumb?.[1]) {
          const img = el("img", { alt: "", src: thumbs.get(`${thumb[0]}:${thumb[1]}`) || null });
          ico.append(img);
          if (!thumbs.has(`${thumb[0]}:${thumb[1]}`)) want[thumb[0]].push([String(thumb[1]), img]);
        } else ico.append(RS.icon(icon || "compass"));
        const row = el("div", { class: `qs-item${i === at ? " on" : ""}`, role: "option", onclick: () => items[i][4](), onmousemove: () => { if (at !== i) { at = i; mark(); } } },
          ico, el("div", {}, el("div", { class: "t", text: title }), sub ? el("div", { class: "s", text: sub }) : null), i === at ? el("span", { class: "k", text: "Enter" }) : null);
        list.append(row);
      });
      if (!items.length) list.append(RS.empty("Nothing matches."));
      for (const kind of ["game", "user"]) {
        if (!want[kind].length) continue;
        RS.thumbs(kind, want[kind].map(([id]) => id)).then((m) => {
          for (const [id, img] of want[kind]) {
            const src = m.get(id);
            if (src) { thumbs.set(`${kind}:${id}`, src); img.src = src; }
          }
        }).catch(() => {});
      }
    }
    function mark() {
      list.querySelectorAll(".qs-item").forEach((row, i) => {
        row.classList.toggle("on", i === at);
        row.querySelector(".k")?.remove();
        if (i === at) {
          row.append(el("span", { class: "k", text: "Enter" }));
          row.scrollIntoView({ block: "nearest" });
        }
      });
    }

    const search = RS.input({ placeholder: "Search games, players, items, or type a command", oninput: (v) => { at = 0; draw(v); } });
    search.input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!items.length) return;
        at = (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        mark();
      } else if (e.key === "Enter") {
        e.preventDefault();
        items[at]?.[4]();
      } else if (e.key === "Escape") {
        closeSwitcher();
      }
    });
    const back = el("div", { class: "qs-back", onclick: (e) => { if (e.target === back) closeSwitcher(); } },
      el("div", { class: "qs", role: "dialog", "aria-label": "RoSeraph quick switcher" }, search, list,
        el("div", { class: "qs-foot" }, el("span", { text: "↑↓ move" }), el("span", { text: "Enter open" }), el("span", { text: "Esc close" }), el("span", { style: "margin-left:auto", text: "RoSeraph" }))));
    wrap.append(back);
    document.documentElement.append(qsHost);
    draw("");
    search.input.focus();
  }

  function closeSwitcher() {
    qsHost?.remove();
    qsHost = null;
  }
  RS.quickSwitcher = openSwitcher;

  document.addEventListener("keydown", (e) => {
    if (!RS.settings.quickSwitcher || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
    e.preventDefault();
    e.stopPropagation();
    openSwitcher();
  }, true);

  // ------------------------------------------------------------------ hook up

  RS.features.push({
    types: ["game"],
    setting: "inlineGame",
    inline: gameBadges,
  });
  friendsPage();
})();
