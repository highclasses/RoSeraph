// RoSeraph: live game stats. On a game page, Active (players), Visits, Favorites and the like / dislike
// counts refresh every few seconds, and the digits roll to the new value like an odometer.
// When a number goes up it flashes green and a small "+N" floats off it.
//
// Roblox's own text nodes are never removed (React keeps references to them); they're emptied and our
// rolling number sits next to them, so Roblox can keep re-rendering safely.
(() => {
  "use strict";

  const EVERY = 10000; // ms between refreshes while the tab is visible
  const ROLL_MS = 900;

  const style = document.createElement("style");
  style.id = "roseraph-live";
  style.textContent = `
    /* !important: Roblox styles plain spans inside some labels (display: table-cell and so on) */
    span.rs-odo { position: relative !important; display: inline-block !important; white-space: nowrap !important; font-variant-numeric: tabular-nums;
      line-height: var(--rs-h, 1.25em) !important; height: var(--rs-h, 1.25em) !important; vertical-align: top !important; padding: 0 !important; margin: 0 !important; width: auto !important; }
    span.rs-odo > span.rs-odo-d, span.rs-odo > span.rs-odo-c { display: inline-block !important; vertical-align: top !important; height: var(--rs-h, 1.25em) !important;
      line-height: var(--rs-h, 1.25em) !important; padding: 0 !important; margin: 0 !important; width: auto !important; float: none !important; }
    span.rs-odo > span.rs-odo-d { overflow: hidden !important; }
    span.rs-odo > span.rs-odo-d.rs-rolling { -webkit-mask-image: linear-gradient(transparent, #000 14%, #000 86%, transparent); mask-image: linear-gradient(transparent, #000 14%, #000 86%, transparent); }
    span.rs-odo-d > span.rs-odo-s { display: block !important; height: auto !important; padding: 0 !important; margin: 0 !important; transition: transform ${ROLL_MS}ms cubic-bezier(.2, .8, .2, 1); }
    span.rs-odo-d.rs-rolling > span.rs-odo-s { will-change: transform; }
    span.rs-odo-s > span { display: block !important; height: var(--rs-h, 1.25em) !important; line-height: var(--rs-h, 1.25em) !important; padding: 0 !important; margin: 0 !important; text-align: center; }
    span.rs-odo > span.rs-odo-sr { position: absolute !important; display: block !important; width: 1px !important; height: 1px !important; overflow: hidden !important; clip: rect(0 0 0 0); white-space: nowrap; }
    .rs-odo.rs-up { animation: rs-odo-flash 1.4s ease-out; }
    @keyframes rs-odo-flash { 0%, 35% { color: #00a650; } }
    span.rs-odo > span.rs-odo-plus { position: absolute !important; display: inline !important; left: 100%; top: 0; margin-left: 4px; color: #00a650; font-size: .78em; font-weight: 700;
      pointer-events: none; white-space: nowrap; animation: rs-odo-plus 1.8s ease-out forwards; }
    @keyframes rs-odo-plus { 0% { opacity: 0; transform: translateY(5px); } 15% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-12px); } }
    .rs-live { display: inline-block; width: 6px; height: 6px; margin: 0 0 1px 6px; border-radius: 50%; background: #00a650; vertical-align: middle; animation: rs-live 2s ease-in-out infinite; }
    @keyframes rs-live { 0%, 100% { box-shadow: 0 0 0 0 rgba(0, 166, 80, .55); } 60% { box-shadow: 0 0 0 5px rgba(0, 166, 80, 0); } }
    /* Roblox gives every About stat a fixed 60px column in one row; exact numbers and RoSeraph's extra stats
       don't fit, so (only when RoSeraph has touched the list) columns size to their content and wrap. */
    ul.game-stat-container:has(> li[data-rs], .rs-odo) { display: flex !important; flex-wrap: wrap !important; row-gap: 14px !important; column-gap: 0 !important; height: auto !important; }
    ul.game-stat-container:has(> li[data-rs], .rs-odo) > li { float: none !important; width: auto !important; min-width: 76px !important; max-width: none !important;
      flex: 1 0 auto !important; padding-right: 24px !important; box-sizing: border-box !important; }
    ul.game-stat-container:has(> li[data-rs], .rs-odo) > li > p { white-space: nowrap !important; overflow: visible !important; text-overflow: clip !important; max-width: none !important; }
    span.rs-upd-ago { display: block !important; margin-top: 2px; font-size: 12px; line-height: 1.3; color: var(--text-secondary, #8a8f98); font-variant-numeric: tabular-nums; white-space: nowrap; }
    @media (prefers-reduced-motion: reduce) { span.rs-odo-d > span.rs-odo-s { transition: none; } .rs-odo.rs-up, .rs-live { animation: none; } span.rs-odo > span.rs-odo-plus { display: none !important; } }
  `;
  (document.head || document.documentElement).append(style);

  const animate = () => RS.settings.animations !== false;

  // ------------------------------------------------------------------ the rolling number

  // Each row is a whole number of pixels tall and strips move in whole pixels, so every digit sits on the
  // same baseline (percent offsets land on fractions of a pixel and the digits look wobbly).
  const rowHeight = (wrap) => Math.max(8, Math.round((parseFloat(getComputedStyle(wrap).fontSize) || 16) * 1.25));

  const place = (strip, i, smooth) => {
    strip.style.transition = smooth ? "" : "none";
    strip.style.transform = `translateY(${-i * (strip.rsH || 20)}px)`;
  };

  function digitCell(start, h) {
    const cell = document.createElement("span");
    cell.className = "rs-odo-d";
    cell.setAttribute("aria-hidden", "true");
    const strip = document.createElement("span");
    strip.className = "rs-odo-s";
    strip.rsH = h;
    for (let i = 0; i < 20; i++) {
      const s = document.createElement("span");
      s.textContent = String(i % 10);
      strip.append(s);
    }
    cell.append(strip);
    cell.rsDigit = start;
    place(strip, start, false);
    return cell;
  }

  // Roll one digit to `to`, always moving the way the number moved (9 → 0 rolls forward through the wrap).
  function roll(cell, to, up, delay) {
    const strip = cell.firstChild;
    let a = cell.rsDigit;
    let b = to;
    if (a === b) return;
    if (up && b < a) b += 10;
    if (!up && b > a) a += 10;
    cell.rsDigit = to;
    cell.classList.add("rs-rolling");
    clearTimeout(cell.rsDone);
    cell.rsDone = setTimeout(() => {
      cell.classList.remove("rs-rolling");
      if (cell.rsDigit === to) place(strip, to, false); // also folds 10-19 back to 0-9
    }, ROLL_MS + delay + 50);
    place(strip, a, false);
    void strip.offsetHeight; // make the browser take the start position before the transition
    strip.style.transitionDelay = `${delay}ms`;
    place(strip, b, true);
  }

  function build(wrap, text, fromZero) {
    const h = rowHeight(wrap);
    wrap.style.setProperty("--rs-h", `${h}px`);
    const sr = document.createElement("span");
    sr.className = "rs-odo-sr";
    sr.textContent = text;
    const cells = [];
    const kids = [sr];
    for (const ch of text) {
      if (ch >= "0" && ch <= "9") {
        const cell = digitCell(fromZero ? 0 : +ch, h);
        cells.push([cell, +ch]);
        kids.push(cell);
      } else {
        const c = document.createElement("span");
        c.className = "rs-odo-c";
        c.setAttribute("aria-hidden", "true");
        c.textContent = /\s/.test(ch) ? " " : ch; // a box holding only a space would shrink to nothing
        kids.push(c);
      }
    }
    wrap.replaceChildren(...kids);
    return cells;
  }

  // Show `text` (with numeric value `n`) inside `target`, rolling from whatever was there before.
  function show(target, text, n) {
    if (!target) return;
    let st = target.rsOdo;
    // Empty Roblox's own text (keep the nodes so React's references stay valid).
    for (const node of target.childNodes) {
      if (node.nodeType === 3 && node.nodeValue !== "") node.nodeValue = "";
    }
    if (!st || !target.contains(st.wrap)) {
      const wrap = document.createElement("span");
      wrap.className = "rs-odo";
      target.append(wrap);
      st = target.rsOdo = { wrap, text: null, n: null };
      watch(target);
      const cells = build(wrap, text, animate());
      if (animate()) requestAnimationFrame(() => cells.forEach(([c, d], i) => roll(c, d, true, i * 35)));
      st.text = text;
      st.n = n;
      return;
    }
    if (st.text === text) return;
    const up = n != null && st.n != null ? n > st.n : true;
    const diff = n != null && st.n != null ? n - st.n : 0;
    const oldCells = [...st.wrap.querySelectorAll(".rs-odo-d")];
    const sameShape = st.text.replace(/\d/g, "0") === text.replace(/\d/g, "0");
    if (!animate()) {
      build(st.wrap, text, false);
    } else if (sameShape) {
      st.wrap.firstChild.textContent = text;
      const digits = [...text].filter((ch) => ch >= "0" && ch <= "9").map(Number);
      digits.forEach((d, i) => roll(oldCells[i], d, up, 0));
    } else {
      // Length changed (999 → 1,000): rebuild with the old digits right-aligned, then roll.
      const oldDigits = [...st.text].filter((ch) => ch >= "0" && ch <= "9").map(Number);
      const cells = build(st.wrap, text, false);
      const offset = cells.length - oldDigits.length;
      cells.forEach(([c, d], i) => {
        const from = i - offset >= 0 ? oldDigits[i - offset] : 0;
        c.rsDigit = from;
        place(c.firstChild, from, false);
      });
      requestAnimationFrame(() => cells.forEach(([c, d]) => roll(c, d, up, 0)));
    }
    if (animate() && up && diff > 0) {
      st.wrap.classList.remove("rs-up");
      void st.wrap.offsetWidth;
      st.wrap.classList.add("rs-up");
      const plus = document.createElement("span");
      plus.className = "rs-odo-plus";
      plus.setAttribute("aria-hidden", "true");
      plus.textContent = `+${RS.short(diff)}`;
      st.wrap.append(plus);
      setTimeout(() => plus.remove(), 1900);
    }
    st.text = text;
    st.n = n;
  }

  // If Roblox rewrites one of these numbers (you liked the game, say), hide its text again and refresh soon.
  const watched = new WeakSet();
  function watch(target) {
    if (watched.has(target)) return;
    watched.add(target);
    new MutationObserver((muts) => {
      const st = target.rsOdo;
      if (!st || !RS.settings.liveStats) return;
      if (muts.every((m) => st.wrap.contains(m.target) || [...m.addedNodes].every((x) => x === st.wrap || st.wrap.contains(x)))) return;
      for (const node of target.childNodes) {
        if (node.nodeType === 3 && node.nodeValue.trim()) {
          node.nodeValue = "";
          soon();
        }
      }
      if (!target.contains(st.wrap)) soon();
    }).observe(target, { childList: true, characterData: true, subtree: true });
  }

  // ------------------------------------------------------------------ finding Roblox's numbers

  function stat(labels) {
    for (const li of document.querySelectorAll("ul.game-stat-container > li, .game-stat")) {
      const label = li.querySelector(".text-label");
      const name = label?.firstChild?.nodeValue?.trim().toLowerCase() || label?.textContent.trim().toLowerCase();
      if (labels.includes(name)) return { li, label, value: li.querySelector(".text-lead") };
    }
    return null;
  }

  const first = (sel) => document.querySelector(sel);
  // Small buttons: exact up to a million, then 2 decimals so it still moves.
  const compact = (n) => (n < 1e6 ? RS.fmt(n) : n < 1e9 ? `${(n / 1e6).toFixed(2)}M` : `${(n / 1e9).toFixed(2)}B`);

  function liveDot(label) {
    if (!label || label.querySelector(".rs-live")) return;
    const dot = document.createElement("span");
    dot.className = "rs-live";
    dot.title = "Updating live (RoSeraph)";
    label.append(dot);
  }

  // ------------------------------------------------------------------ "Updated": exact time + ticking "ago"

  let lastUpdated = null; // ms of the version we're showing
  let agoNode = null;
  let agoTimer = 0;

  const stamp = (d) => d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });

  // Exact for the first day ("3m 12s ago"), then the usual "4 days ago".
  const agoText = (ms) => {
    const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ago`;
    return RS.ago(new Date(ms).toISOString());
  };

  const tickAgo = () => {
    if (!agoNode?.isConnected || lastUpdated == null) {
      clearInterval(agoTimer);
      agoTimer = 0;
      return;
    }
    if (!document.hidden) agoNode.textContent = agoText(lastUpdated);
  };

  function updated(iso, name) {
    const ms = Date.parse(iso);
    const row = stat(["updated", "last updated"]);
    if (!row || !ms) return;
    const d = new Date(ms);
    const changed = lastUpdated != null && ms > lastUpdated; // only forward, so a stale API answer can't cry wolf
    lastUpdated = ms;
    show(row.value, stamp(d), null);
    row.value.title = `Last updated ${d.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" })}`;
    if (!agoNode?.isConnected) {
      agoNode = document.createElement("span");
      agoNode.className = "rs-upd-ago";
      row.li.append(agoNode);
    }
    agoNode.textContent = agoText(ms);
    if (!agoTimer) agoTimer = setInterval(tickAgo, 1000);
    liveDot(row.label);
    if (changed) {
      // The game was just updated while you were on the page.
      const wrap = row.value.rsOdo?.wrap;
      if (wrap && animate()) {
        wrap.classList.remove("rs-up");
        void wrap.offsetWidth;
        wrap.classList.add("rs-up");
      }
      RS.toast(`${name || "This experience"} just updated`);
    }
  }

  // ------------------------------------------------------------------ refreshing

  let timer = 0;
  let busy = false;
  let fails = 0;
  let soonTimer = 0;
  const soon = () => {
    clearTimeout(soonTimer);
    soonTimer = setTimeout(tick, 1500);
  };

  async function tick() {
    clearTimeout(timer);
    timer = setTimeout(tick, EVERY * Math.min(6, 1 + fails));
    const page = RS.page();
    if (busy || page.type !== "game" || !RS.settings.liveStats || !RS.settings.inlineGame || document.hidden) return;
    busy = true;
    try {
      const uni = await RS.universeFor(page.id);
      const [games, votes] = await Promise.all([
        RS.getJson(`https://games.roblox.com/v1/games?universeIds=${uni}`, { tries: 1 }),
        RS.getJson(`https://games.roblox.com/v1/games/votes?universeIds=${uni}`, { tries: 1 }).catch(() => null),
      ]);
      const g = games?.data?.[0];
      if (!g) throw new Error("no game");
      fails = 0;

      const active = stat(["active", "playing", "players"]);
      if (active && typeof g.playing === "number") {
        show(active.value, RS.fmt(g.playing), g.playing);
        liveDot(active.label);
      }
      const visits = stat(["visits"]);
      if (visits && typeof g.visits === "number") {
        show(visits.value, RS.fmt(g.visits), g.visits);
        visits.value.title = `${RS.fmt(g.visits)} visits`;
      }
      const favs = stat(["favorites", "favourites"]);
      if (favs && typeof g.favoritedCount === "number") show(favs.value, RS.fmt(g.favoritedCount), g.favoritedCount);
      if (typeof g.favoritedCount === "number") show(first(".favorite-button .text-favorite, .favoriteCount, #game-favorite-icon-label"), compact(g.favoritedCount), g.favoritedCount);

      updated(g.updated, g.name);

      const v = votes?.data?.[0];
      if (v && typeof v.upVotes === "number" && typeof v.downVotes === "number") {
        show(first("#vote-up-text"), compact(v.upVotes), v.upVotes);
        show(first("#vote-down-text"), compact(v.downVotes), v.downVotes);
        const total = v.upVotes + v.downVotes;
        const ratio = stat(["likes / dislikes"]);
        if (ratio) show(ratio.value, `${RS.fmt(v.upVotes)} / ${RS.fmt(v.downVotes)}`, null);
        if (total) {
          const liked = stat(["liked"]);
          if (liked) show(liked.value, RS.pct(v.upVotes / total), v.upVotes / total);
          const bar = first(".vote-background .vote-percentage, .vote-percentage");
          if (bar) bar.style.width = `${((v.upVotes / total) * 100).toFixed(2)}%`;
        }
      }
    } catch {
      fails++;
    } finally {
      busy = false;
    }
  }

  // Our own "Liked" and "Likes / dislikes" rows fill in from the first load; start after that.
  setTimeout(tick, 2500);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) soon();
  });

  RS.live = { show, updated }; // used by the test page
})();
