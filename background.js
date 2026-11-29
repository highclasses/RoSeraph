// RoSeraph background worker: every minute, checks starred players and notifies when one starts playing.
// The toolbar icon shows how many starred players are in a game right now.
// Every 10 minutes it also checks pinned games and notifies when one gets updated.
importScripts("shared/settings.js");

const POLL = "rs-poll";

chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);

function setup() {
  chrome.alarms.create(POLL, { periodInMinutes: 1 });
  chrome.action.setBadgeBackgroundColor({ color: "#00a650" });
  poll();
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL) {
    poll();
    checkForNewFiles();
  }
});

// ------------------------------------------------------------------ self-update (unpacked installs)
// The GitHub updater (update.ps1) drops new files into the extension's folder, writing manifest.json last.
// Brave keeps running the old copy until the extension is reloaded, so when the manifest on disk has a newer
// version than the one running, reload. Web Store installs never get here.

const newer = (a, b) => {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
};

async function checkForNewFiles() {
  try {
    const self = await chrome.management.getSelf();
    if (self.installType !== "development") return;
    const disk = await (await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" })).json();
    const running = chrome.runtime.getManifest().version;
    if (disk?.version && newer(disk.version, running)) {
      await chrome.storage.local.set({ rs_updated_from: running });
      chrome.runtime.reload();
    }
  } catch {
    /* a half-written manifest during an update: try again next minute */
  }
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== "update") return;
  const { rs_updated_from: from } = await chrome.storage.local.get("rs_updated_from");
  if (!from) return;
  await chrome.storage.local.remove("rs_updated_from");
  chrome.notifications.create("rs-updated", {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: `RoSeraph updated to ${chrome.runtime.getManifest().version}`,
    message: "Refresh any open Roblox tabs to use the new version.",
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && (changes.rs_watch || changes.friendAlerts || changes.onlineAlerts)) poll();
  if (area === "sync" && (changes.rs_pins || changes.updateAlerts)) chrome.storage.session.set({ rs_update_at: 0 });
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "rs-poll") {
    poll().then(() => reply({ ok: true }));
    return true;
  }
});

let csrf = null;
async function presence(ids) {
  for (let i = 0; i < 3; i++) {
    const headers = { "Content-Type": "application/json" };
    if (csrf) headers["x-csrf-token"] = csrf;
    const res = await fetch("https://presence.roblox.com/v1/presence/users", { method: "POST", credentials: "include", headers, body: JSON.stringify({ userIds: ids }) });
    const fresh = res.headers.get("x-csrf-token");
    if (res.status === 403 && fresh && fresh !== csrf) {
      csrf = fresh;
      continue;
    }
    if (!res.ok) throw new Error(`presence ${res.status}`);
    return (await res.json()).userPresences || [];
  }
  return [];
}

let polling = null;
function poll() {
  if (!polling) {
    polling = Promise.all([
      doPoll().catch((err) => console.warn("[RoSeraph] poll failed", err)),
      checkUpdates().catch((err) => console.warn("[RoSeraph] update check failed", err)),
    ]).finally(() => (polling = null));
  }
  return polling;
}

// ---------- pinned game updates
async function checkUpdates() {
  const { rs_update_at: last = 0 } = await chrome.storage.session.get({ rs_update_at: 0 });
  if (Date.now() - last < 9.5 * 60000) return;
  await chrome.storage.session.set({ rs_update_at: Date.now() });
  const { updateAlerts, rs_pins: pins = [] } = await chrome.storage.sync.get({ updateAlerts: RS_DEFAULTS.updateAlerts, rs_pins: [] });
  if (!updateAlerts) return;
  const unis = [...new Set(pins.map((p) => p.universeId).filter((u) => /^\d+$/.test(String(u))))].slice(0, 50);
  if (!unis.length) return;
  const res = await fetch(`https://games.roblox.com/v1/games?universeIds=${unis.join(",")}`, { credentials: "omit" });
  if (!res.ok) return;
  const games = (await res.json()).data || [];
  const { rs_updated: seen = {} } = await chrome.storage.local.get({ rs_updated: {} });
  for (const g of games) {
    const prev = seen[g.id];
    // Only notify for a change we saw happen (not the first time a game is checked).
    if (prev && g.updated && new Date(g.updated) > new Date(prev)) notifyUpdate(g);
    if (g.updated) seen[g.id] = g.updated;
  }
  await chrome.storage.local.set({ rs_updated: seen });
}

function notifyUpdate(g) {
  const id = `rsu-${g.id}-${Date.now()}`;
  chrome.notifications.create(id, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: `${g.name} just updated`,
    message: "A game you pinned in RoSeraph has a new version.",
    buttons: [{ title: "Open game" }],
    priority: 0,
  });
  chrome.storage.session.get({ rs_notes: {} }).then(({ rs_notes }) => {
    rs_notes[id] = { url: `https://www.roblox.com/games/${g.rootPlaceId}` };
    chrome.storage.session.set({ rs_notes });
  });
}

async function doPoll() {
  const { friendAlerts, onlineAlerts, rs_watch: watch = [] } = await chrome.storage.sync.get({ friendAlerts: RS_DEFAULTS.friendAlerts, onlineAlerts: RS_DEFAULTS.onlineAlerts, rs_watch: [] });
  if (!watch.length) {
    await chrome.action.setBadgeText({ text: "" });
    await chrome.storage.session.set({ rs_presence: {}, rs_presence_at: Date.now() });
    return;
  }
  const all = [];
  for (let i = 0; i < watch.length; i += 50) all.push(...(await presence(watch.slice(i, i + 50).map((w) => w.id))));

  const { rs_presence: before = {} } = await chrome.storage.session.get({ rs_presence: {} });
  const now = {};
  let playing = 0;
  for (const p of all) {
    now[p.userId] = { type: p.userPresenceType, place: p.lastLocation || "", placeId: p.placeId || p.rootPlaceId || null, gameId: p.gameId || null };
    if (p.userPresenceType === 2) playing++;
    const prev = before[p.userId];
    // Notify when someone goes into a game (not on the very first check, so startup doesn't spam).
    if (friendAlerts && prev && prev.type !== 2 && p.userPresenceType === 2) {
      const w = watch.find((x) => String(x.id) === String(p.userId));
      notify(w, now[p.userId]);
    } else if (onlineAlerts && prev && (prev.type === 0 || prev.type === 4) && p.userPresenceType === 1) {
      const w = watch.find((x) => String(x.id) === String(p.userId));
      notifyOnline(w);
    }
  }
  await chrome.storage.session.set({ rs_presence: now, rs_presence_at: Date.now() });
  await chrome.action.setBadgeText({ text: playing ? String(playing) : "" });
  await chrome.action.setTitle({ title: playing ? `RoSeraph: ${playing} starred player${playing > 1 ? "s" : ""} in game` : "RoSeraph" });
}

function notify(user, p) {
  const name = user?.displayName || user?.name || "A starred player";
  const id = `rs-${user?.id}-${Date.now()}`;
  chrome.notifications.create(id, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: `${name} started playing`,
    message: p.place || "Their game is private",
    buttons: p.placeId && p.gameId ? [{ title: "Join them" }, { title: "Open profile" }] : [{ title: "Open profile" }],
    priority: 1,
  });
  chrome.storage.session.get({ rs_notes: {} }).then(({ rs_notes }) => {
    rs_notes[id] = { userId: user?.id, placeId: p.placeId, gameId: p.gameId };
    chrome.storage.session.set({ rs_notes });
  });
}

function notifyOnline(user) {
  const id = `rso-${user?.id}-${Date.now()}`;
  chrome.notifications.create(id, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: `${user?.displayName || user?.name || "A starred player"} is online`,
    message: "They just came online on Roblox.",
    priority: 0,
  });
  chrome.storage.session.get({ rs_notes: {} }).then(({ rs_notes }) => {
    rs_notes[id] = { url: `https://www.roblox.com/users/${user?.id}/profile` };
    chrome.storage.session.set({ rs_notes });
  });
}

async function noteTarget(id) {
  const { rs_notes = {} } = await chrome.storage.session.get({ rs_notes: {} });
  return rs_notes[id];
}

chrome.notifications.onClicked.addListener(async (id) => {
  const t = await noteTarget(id);
  if (t?.url) chrome.tabs.create({ url: t.url });
  else if (t?.userId) chrome.tabs.create({ url: `https://www.roblox.com/users/${t.userId}/profile` });
  chrome.notifications.clear(id);
});

chrome.notifications.onButtonClicked.addListener(async (id, index) => {
  const t = await noteTarget(id);
  if (!t) return;
  if (t.url) {
    chrome.tabs.create({ url: t.url });
    chrome.notifications.clear(id);
    return;
  }
  const canJoin = t.placeId && t.gameId;
  if (canJoin && index === 0) {
    chrome.tabs.create({ url: `https://www.roblox.com/games/start?placeId=${t.placeId}&gameInstanceId=${t.gameId}&rs_autojoin=1` });
  } else {
    chrome.tabs.create({ url: `https://www.roblox.com/users/${t.userId}/profile` });
  }
  chrome.notifications.clear(id);
});
