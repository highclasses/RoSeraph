// RoSeraph core: helpers shared by every content-script file.
// All content scripts run in the same isolated world, so they share the global RS object.
(() => {
  "use strict";
  if (globalThis.RS) return;

  const RS = (globalThis.RS = {
    version: chrome.runtime.getManifest().version,
    settings: { ...globalThis.RS_DEFAULTS },
    collapsed: {},
    features: [], // { types, panel(page) -> cards, inline(page) }
    tabs: [],
  });

  // ------------------------------------------------------------------ DOM

  RS.el = (tag, props = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key === "html") node.innerHTML = value; // only used with constant SVG markup from RS.ICONS
      else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : String(value));
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      node.append(kid instanceof Node ? kid : String(kid));
    }
    return node;
  };

  RS.chunk = (arr, size) => {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  };

  RS.sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ------------------------------------------------------------------ formatting

  const num = (n) => typeof n === "number" && isFinite(n);
  RS.fmt = (n) => (num(n) ? n.toLocaleString() : "—");
  RS.short = (n) => {
    if (!num(n)) return "—";
    const abs = Math.abs(n);
    for (const [size, suffix] of [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]]) {
      if (abs >= size) return (n / size).toFixed(abs / size >= 100 ? 0 : 1).replace(/\.0$/, "") + suffix;
    }
    return String(n);
  };
  RS.date = (iso) => {
    const d = new Date(iso);
    return iso && !isNaN(d) ? d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";
  };
  RS.ago = (iso) => {
    const secs = (Date.now() - new Date(iso)) / 1000;
    if (!iso || isNaN(secs)) return "—";
    const steps = [[31536000, "year"], [2592000, "month"], [86400, "day"], [3600, "hour"], [60, "minute"]];
    for (const [size, unit] of steps) {
      const v = Math.floor(secs / size);
      if (v >= 1) return `${v} ${unit}${v > 1 ? "s" : ""} ago`;
    }
    return "just now";
  };
  RS.age = (iso) => {
    const days = Math.floor((Date.now() - new Date(iso)) / 86400000);
    if (!iso || isNaN(days)) return "—";
    const years = Math.floor(days / 365);
    return years ? `${years}y ${days % 365}d` : `${days}d`;
  };
  RS.pct = (fraction) => {
    if (!num(fraction)) return "—";
    const p = fraction * 100;
    if (p > 0 && p < 0.1) return "<0.1%";
    return `${p.toFixed(p < 10 ? 1 : 0)}%`;
  };

  // ------------------------------------------------------------------ network

  RS.getJson = async (url, { tries = 3 } = {}) => {
    for (let i = 0; i < tries; i++) {
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 429 && i < tries - 1) {
        await RS.sleep(1500 * (i + 1));
        continue;
      }
      if (res.status === 429) throw new Error("Roblox is rate limiting. Wait a bit and retry.");
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
      return res.json();
    }
  };

  let csrfToken = null;
  RS.postJson = async (url, body) => {
    csrfToken = csrfToken || document.querySelector('meta[name="csrf-token"]')?.dataset.token || null;
    for (let i = 0; i < 3; i++) {
      const headers = { "Content-Type": "application/json" };
      if (csrfToken) headers["x-csrf-token"] = csrfToken;
      const res = await fetch(url, { method: "POST", credentials: "include", headers, body: JSON.stringify(body) });
      const fresh = res.headers.get("x-csrf-token");
      if (res.status === 403 && fresh && fresh !== csrfToken) {
        csrfToken = fresh;
        continue;
      }
      if (res.status === 429 && i < 2) {
        await RS.sleep(1500 * (i + 1));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
      return res.json();
    }
    throw new Error("Request failed (are you logged in?)");
  };

  // ------------------------------------------------------------------ Roblox data helpers

  RS.myId = () => document.querySelector('meta[name="user-data"]')?.dataset.userid || null;

  const THUMB_URL = {
    user: (ids, size) => `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${ids}&size=${size}&format=Png&isCircular=false`,
    avatar: (ids, size) => `https://thumbnails.roblox.com/v1/users/avatar?userIds=${ids}&size=${size}&format=Png&isCircular=false`,
    game: (ids, size) => `https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids}&size=${size}&format=Png&isCircular=false`,
    asset: (ids, size) => `https://thumbnails.roblox.com/v1/assets?assetIds=${ids}&size=${size}&format=Png&isCircular=false`,
    badge: (ids, size) => `https://thumbnails.roblox.com/v1/badges/icons?badgeIds=${ids}&size=${size}&format=Png&isCircular=false`,
    pass: (ids, size) => `https://thumbnails.roblox.com/v1/game-passes?gamePassIds=${ids}&size=${size}&format=Png&isCircular=false`,
    group: (ids, size) => `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${ids}&size=${size}&format=Png&isCircular=false`,
    bundle: (ids, size) => `https://thumbnails.roblox.com/v1/bundles/thumbnails?bundleIds=${ids}&size=${size}&format=Png&isCircular=false`,
  };
  const DEFAULT_SIZE = { avatar: "420x420", user: "48x48", game: "150x150", asset: "110x110", badge: "150x150", pass: "150x150", group: "150x150", bundle: "150x150" };
  const thumbCache = new Map();

  // kind: user | game | asset | badge | pass | group | bundle. Returns Map(id -> image url).
  RS.thumbs = async (kind, ids, size = DEFAULT_SIZE[kind]) => {
    const out = new Map();
    const need = [];
    for (const id of new Set(ids.map(String))) {
      const key = `${kind}:${size}:${id}`;
      if (thumbCache.has(key)) out.set(id, thumbCache.get(key));
      else need.push(id);
    }
    for (const part of RS.chunk(need, 100)) {
      try {
        const d = await RS.getJson(THUMB_URL[kind](part.join(","), size));
        for (const t of d.data || []) {
          const url = t.state === "Completed" ? t.imageUrl : null;
          thumbCache.set(`${kind}:${size}:${t.targetId}`, url);
          out.set(String(t.targetId), url);
        }
      } catch { /* thumbnails are optional */ }
    }
    return out;
  };

  // pairs: [[id, <img>], ...] - fills each image when its thumbnail arrives.
  RS.fillThumbs = async (kind, pairs, size) => {
    if (!pairs.length) return;
    const map = await RS.thumbs(kind, pairs.map((p) => p[0]), size);
    for (const [id, img] of pairs) {
      const url = map.get(String(id));
      if (url) img.src = url;
    }
  };

  // Player faces in a server, from the server list's playerTokens.
  const faceCache = new Map();
  RS.faces = async (tokens) => {
    const out = new Map();
    const need = tokens.filter((t) => {
      if (faceCache.has(t)) {
        out.set(t, faceCache.get(t));
        return false;
      }
      return true;
    });
    for (const part of RS.chunk(need, 100)) {
      try {
        const d = await RS.postJson(
          "https://thumbnails.roblox.com/v1/batch",
          part.map((token) => ({ requestId: token, token, type: "AvatarHeadShot", size: "48x48", format: "png", isCircular: true }))
        );
        for (const t of d.data || []) {
          const url = t.state === "Completed" ? t.imageUrl : null;
          faceCache.set(t.requestId, url);
          out.set(t.requestId, url);
        }
      } catch { /* optional */ }
    }
    return out;
  };

  RS.users = async (ids) => {
    const out = new Map();
    for (const part of RS.chunk([...new Set(ids.map(Number))], 100)) {
      const d = await RS.postJson("https://users.roblox.com/v1/users", { userIds: part, excludeBannedUsers: false });
      for (const u of d.data || []) out.set(String(u.id), u);
    }
    return out;
  };

  // userPresenceType: 0 offline, 1 online (website/app), 2 in game, 3 in Studio, 4 invisible
  RS.presence = async (ids) => {
    const out = new Map();
    for (const part of RS.chunk([...new Set(ids.map(Number))], 50)) {
      const d = await RS.postJson("https://presence.roblox.com/v1/presence/users", { userIds: part });
      for (const p of d.userPresences || []) out.set(String(p.userId), p);
    }
    return out;
  };

  RS.friendIds = async (userId) => {
    const ids = [];
    try {
      let cursor = "";
      for (let i = 0; i < 20; i++) {
        const d = await RS.getJson(`https://friends.roblox.com/v1/users/${userId}/friends/find?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
        const items = d.PageItems || d.pageItems || d.data || [];
        ids.push(...items.map((x) => x.id ?? x.Id).filter(Boolean));
        cursor = d.NextCursor || d.nextCursor || d.nextPageCursor;
        if (!cursor || !items.length) break;
      }
    } catch { /* fall back below */ }
    if (!ids.length) {
      const d = await RS.getJson(`https://friends.roblox.com/v1/users/${userId}/friends`);
      ids.push(...(d.data || []).map((x) => x.id));
    }
    return [...new Set(ids.map(String))];
  };

  // A player's limiteds (with RAP). Cached per page load; null when their inventory is private.
  const collectibleCache = new Map();
  RS.collectibles = (userId) => {
    userId = String(userId);
    if (!collectibleCache.has(userId)) {
      collectibleCache.set(userId, (async () => {
        const can = await RS.getJson(`https://inventory.roblox.com/v1/users/${userId}/can-view-inventory`).catch(() => ({ canView: false }));
        if (!can.canView) return null;
        const items = [];
        let cursor = "";
        let capped = false;
        for (let i = 0; i < 10; i++) {
          const d = await RS.getJson(`https://inventory.roblox.com/v1/users/${userId}/assets/collectibles?limit=100&sortOrder=Desc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
          items.push(...(d.data || []));
          cursor = d.nextPageCursor;
          if (!cursor) break;
          if (i === 9) capped = true;
        }
        const rap = items.reduce((a, x) => a + (x.recentAveragePrice || 0), 0);
        return { items, rap, capped };
      })().catch((err) => {
        collectibleCache.delete(userId);
        throw err;
      }));
    }
    return collectibleCache.get(userId);
  };

  // Your own total RAP, kept for 10 minutes across pages.
  RS.myRap = async (force = false) => {
    const me = RS.myId();
    if (!me) return null;
    const saved = await RS.local.get("rs_myrap", null);
    if (!force && saved && saved.id === me && Date.now() - saved.at < 600000) return saved;
    const c = await RS.collectibles(me);
    if (!c) return null;
    const out = { id: me, rap: c.rap, count: c.items.length, capped: c.capped, at: Date.now() };
    await RS.local.set("rs_myrap", out);
    return out;
  };

  // Robux -> US dollars (Roblox's own pack prices and the DevEx rate).
  RS.PACKS = [[400, 4.99], [800, 9.99], [1700, 19.99], [4500, 49.99], [10000, 99.99], [22500, 199.99]];
  RS.DEVEX = 0.0038;
  RS.usd = (n) => `$${n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString()}`;

  const universeCache = new Map();
  RS.universeFor = (placeId) => {
    placeId = String(placeId);
    if (!universeCache.has(placeId)) {
      universeCache.set(
        placeId,
        (async () => {
          const page = RS.page();
          if (page.type === "game" && page.id === placeId) {
            const fromDom = document.querySelector("[data-universe-id]")?.dataset.universeId;
            if (fromDom && /^\d+$/.test(fromDom)) return fromDom;
          }
          try {
            const d = await RS.getJson(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            if (d?.universeId) return String(d.universeId);
          } catch { /* next source */ }
          const list = await RS.getJson(`https://games.roblox.com/v1/games/multiget-place-details?placeIds=${placeId}`);
          if (list?.[0]?.universeId) return String(list[0].universeId);
          throw new Error("Couldn't find this game's universe ID");
        })().catch((err) => {
          universeCache.delete(placeId);
          throw err;
        })
      );
    }
    return universeCache.get(placeId);
  };

  // ------------------------------------------------------------------ page detection

  const PAGE_LABEL = { game: "Experience", user: "Profile", item: "Item", bundle: "Bundle", group: "Community", gamepass: "Game pass", badge: "Badge", home: "Home", trades: "Trades", other: "Roblox" };

  RS.page = () => {
    const path = location.pathname.replace(/^\/[a-z]{2}(?:-[a-z]{2,4})?(?=\/)/i, "");
    const params = new URLSearchParams(location.search);
    const make = (type, id, extra = {}) => ({ type, id, label: PAGE_LABEL[type], ...extra });
    let m;
    if (/^\/games\/start/i.test(path) && /^\d+$/.test(params.get("placeId") || "")) {
      return make("game", params.get("placeId"), { gameInstanceId: params.get("gameInstanceId") });
    }
    if ((m = path.match(/^\/games\/(\d+)/i))) return make("game", m[1]);
    if ((m = path.match(/^\/users\/(\d+)/i))) return make("user", m[1]);
    if ((m = path.match(/^\/catalog\/(\d+)/i))) return make("item", m[1]);
    if ((m = path.match(/^\/bundles\/(\d+)/i))) return make("bundle", m[1]);
    if ((m = path.match(/^\/(?:groups|communities)\/(\d+)/i))) return make("group", m[1]);
    if ((m = path.match(/^\/game-pass\/(\d+)/i))) return make("gamepass", m[1]);
    if ((m = path.match(/^\/badges\/(\d+)/i))) return make("badge", m[1]);
    if (/^\/(home)?\/?$/i.test(path)) return make("home", null);
    if (/^\/trades?\b/i.test(path)) return make("trades", null);
    return make("other", null);
  };

  // ------------------------------------------------------------------ actions

  RS.join = (placeId, gameId) => {
    window.postMessage({ __rs: "join", placeId: String(placeId), gameId: gameId || null, method: RS.settings.joinMethod }, location.origin);
    RS.toast?.("Launching Roblox…");
  };

  RS.serverLink = (placeId, gameId) => `https://www.roblox.com/games/start?placeId=${placeId}&gameInstanceId=${gameId}`;

  RS.copy = async (text, label = "Copied") => {
    try {
      await navigator.clipboard.writeText(String(text));
      RS.toast?.(label);
    } catch {
      RS.toast?.("Couldn't copy");
    }
  };

  // ------------------------------------------------------------------ storage: pins, recent, starred friends

  RS.local = {
    get: (key, fallback) => chrome.storage.local.get({ [key]: fallback }).then((r) => r[key]),
    set: (key, value) => chrome.storage.local.set({ [key]: value }),
  };
  RS.sync = {
    get: (key, fallback) => chrome.storage.sync.get({ [key]: fallback }).then((r) => r[key]),
    set: (key, value) => chrome.storage.sync.set({ [key]: value }),
  };

  RS.getPins = () => RS.sync.get("rs_pins", []);
  RS.isPinned = async (placeId) => (await RS.getPins()).some((p) => String(p.placeId) === String(placeId));
  RS.togglePin = async (game) => {
    const pins = await RS.getPins();
    const i = pins.findIndex((p) => String(p.placeId) === String(game.placeId));
    if (i >= 0) pins.splice(i, 1);
    else pins.unshift({ placeId: String(game.placeId), universeId: game.universeId ? String(game.universeId) : null, name: game.name });
    await RS.sync.set("rs_pins", pins.slice(0, 40));
    return i < 0;
  };

  RS.getRecent = () => RS.local.get("rs_recent", []);
  RS.saveRecent = async (game) => {
    if (!RS.settings.trackRecent || !game?.placeId) return;
    const list = (await RS.getRecent()).filter((g) => String(g.placeId) !== String(game.placeId));
    list.unshift({ placeId: String(game.placeId), universeId: game.universeId ? String(game.universeId) : null, name: game.name || `Place ${game.placeId}`, at: Date.now() });
    await RS.local.set("rs_recent", list.slice(0, 30));
  };

  RS.getWatch = () => RS.sync.get("rs_watch", []);
  RS.isWatched = async (id) => (await RS.getWatch()).some((w) => String(w.id) === String(id));
  RS.toggleWatch = async (user) => {
    const list = await RS.getWatch();
    const i = list.findIndex((w) => String(w.id) === String(user.id));
    if (i >= 0) list.splice(i, 1);
    else list.push({ id: Number(user.id), name: user.name, displayName: user.displayName || user.name });
    await RS.sync.set("rs_watch", list.slice(0, 50));
    return i < 0;
  };
})();
