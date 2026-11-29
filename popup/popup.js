// RoSeraph toolbar popup: search, starred players, pinned games, quick settings.
const $ = (sel) => document.querySelector(sel);
const msg = $("#msg");

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid instanceof Node ? kid : String(kid));
  return node;
}

const say = (text, isError = false) => {
  msg.textContent = text;
  msg.classList.toggle("err", isError);
};
const open = (url) => {
  chrome.tabs.create({ url });
  window.close();
};

// ---------- search
let kind = "user";
const PLACEHOLDER = { user: "Username or ID", game: "Place ID or game link", item: "Item ID or link", group: "Community ID or link" };
for (const b of document.querySelectorAll("#kind button")) {
  b.addEventListener("click", () => {
    kind = b.dataset.kind;
    document.querySelectorAll("#kind button").forEach((x) => x.classList.toggle("on", x === b));
    $("#q").placeholder = PLACEHOLDER[kind];
    $("#q").focus();
  });
}

$("#search").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("#q").value.trim().replace(/^@/, "");
  if (!q) return;
  try {
    const url = new URL(q);
    if (url.protocol === "https:" && /(^|\.)roblox\.com$/i.test(url.hostname)) return open(url.href);
    return say("That link isn't on roblox.com", true);
  } catch { /* not a link */ }

  if (kind === "user") {
    if (/^\d+$/.test(q)) return open(`https://www.roblox.com/users/${q}/profile`);
    if (!/^[A-Za-z0-9_]{3,20}$/.test(q)) return say("Usernames are 3–20 letters, numbers or _", true);
    say("Looking up…");
    try {
      const res = await fetch("https://users.roblox.com/v1/usernames/users", {
        method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usernames: [q], excludeBannedUsers: false }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const user = (await res.json())?.data?.[0];
      return open(user ? `https://www.roblox.com/users/${user.id}/profile` : `https://www.roblox.com/search/users?keyword=${encodeURIComponent(q)}`);
    } catch (err) {
      return say(`Lookup failed: ${err.message}`, true);
    }
  }
  if (!/^\d+$/.test(q)) return say("Enter a number ID or a roblox.com link", true);
  open({ game: `https://www.roblox.com/games/${q}`, item: `https://www.roblox.com/catalog/${q}`, group: `https://www.roblox.com/communities/${q}` }[kind]);
});

// ---------- thumbnails (no cookies needed)
async function thumbs(path, ids, size) {
  if (!ids.length) return new Map();
  try {
    const res = await fetch(`https://thumbnails.roblox.com/v1/${path}=${ids.join(",")}&size=${size}&format=Png&isCircular=false`, { credentials: "omit" });
    const d = await res.json();
    return new Map((d.data || []).map((t) => [String(t.targetId), t.state === "Completed" ? t.imageUrl : null]));
  } catch {
    return new Map();
  }
}

// ---------- starred players (status comes from the background worker)
const STATUS = { 0: ["Offline", ""], 1: ["Online", "online"], 2: ["In game", "ingame"], 3: ["In Studio", "studio"], 4: ["Offline", ""] };

async function drawStarred() {
  const box = $("#starred");
  const [{ rs_watch: watch = [] }, { rs_presence: pres = {}, rs_presence_at: at }] = await Promise.all([
    chrome.storage.sync.get({ rs_watch: [] }),
    chrome.storage.session.get({ rs_presence: {}, rs_presence_at: null }),
  ]);
  if (!watch.length) {
    box.replaceChildren(el("p", { class: "empty", text: "Star players on their profile (or in the Friends tab) to track them here and get alerts." }));
    return;
  }
  const heads = await thumbs("users/avatar-headshot?userIds", watch.map((w) => w.id), "48x48");
  const rank = (t) => ({ 2: 0, 3: 1, 1: 2 }[t] ?? 3);
  const people = watch.map((w) => ({ ...w, p: pres[w.id] || { type: 0 } })).sort((a, b) => rank(a.p.type) - rank(b.p.type));
  box.replaceChildren(
    ...people.slice(0, 8).map((w) => {
      const [label, cls] = STATUS[w.p.type] || STATUS[0];
      return el("a", { class: "li", onclick: () => open(`https://www.roblox.com/users/${w.id}/profile`) },
        el("img", { src: heads.get(String(w.id)) || null, alt: "" }),
        el("div", { class: "main" }, el("div", { class: "t", text: w.displayName || w.name }), el("div", { class: "s", text: w.p.type === 2 && w.p.place ? `Playing ${w.p.place}` : label })),
        el("span", { class: `dot ${cls}` }));
    }),
    ...(at ? [el("p", { class: "empty", text: `Checked ${Math.max(0, Math.round((Date.now() - at) / 60000))} min ago` })] : [])
  );
}

$("#refresh").addEventListener("click", async () => {
  $("#refresh").textContent = "…";
  await chrome.runtime.sendMessage({ type: "rs-poll" }).catch(() => {});
  $("#refresh").textContent = "↻";
  drawStarred();
});

// ---------- pinned games
async function drawPins() {
  const box = $("#pins");
  const { rs_pins: pins = [] } = await chrome.storage.sync.get({ rs_pins: [] });
  if (!pins.length) {
    box.replaceChildren(el("p", { class: "empty", text: "Pin games from their page (Pin button under Play)." }));
    return;
  }
  const icons = await thumbs("games/icons?universeIds", pins.map((p) => p.universeId).filter(Boolean), "50x50");
  box.replaceChildren(
    ...pins.slice(0, 6).map((p) =>
      el("a", { class: "li", onclick: () => open(`https://www.roblox.com/games/${p.placeId}`) },
        el("img", { src: (p.universeId && icons.get(String(p.universeId))) || null, alt: "" }),
        el("div", { class: "main" }, el("div", { class: "t", text: p.name }), el("div", { class: "s", text: `Place ${p.placeId}` }))))
  );
}

// ---------- quick settings (the ones marked popup: true)
async function drawSettings() {
  const saved = await chrome.storage.sync.get(RS_DEFAULTS);
  $("#settings").replaceChildren(
    ...RS_SETTINGS.filter((s) => s.popup && s.type === "toggle").map((s) => {
      const input = el("input", { type: "checkbox" });
      input.checked = Boolean(saved[s.key]);
      input.addEventListener("change", () => chrome.storage.sync.set({ [s.key]: input.checked }).then(() => say("Saved")));
      return el("label", { class: "sw" }, el("span", { text: s.label }), input);
    })
  );
}

drawStarred();
drawPins();
drawSettings();
