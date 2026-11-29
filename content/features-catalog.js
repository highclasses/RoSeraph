// RoSeraph: marketplace items, bundles, game passes and badges.
// On the page: an info card under the item block (IDs, sales, favourites, limited resale deal check + price chart).
(() => {
  "use strict";
  const { el } = RS;

  const ASSET_TYPES = {
    2: "T-Shirt", 8: "Hat", 11: "Shirt", 12: "Pants", 17: "Head", 18: "Face", 19: "Gear", 41: "Hair", 42: "Face accessory",
    43: "Neck", 44: "Shoulder", 45: "Front", 46: "Back", 47: "Waist", 61: "Emote", 64: "T-Shirt (3D)", 65: "Shirt (3D)",
    66: "Pants (3D)", 67: "Jacket", 68: "Sweater", 69: "Shorts", 70: "Left shoe", 71: "Right shoe", 72: "Dress / skirt",
    76: "Eyebrows", 77: "Eyelashes", 78: "Mood", 79: "Dynamic head",
  };

  const itemAnchor = () =>
    document.querySelector("#item-details-container .page-content > div > .clearfix") ||
    document.querySelector("#item-details-container .clearfix") ||
    document.querySelector("#item-container") ||
    document.querySelector("#item-details-container");

  // Resale block for limiteds: RAP, deal check, price chart with ranges.
  async function resaleBlock(id, lowest) {
    const r = await RS.getJson(`https://economy.roblox.com/v1/assets/${id}/resale-data`);
    const points = (r.priceDataPoints || []).map((p) => ({ t: Date.parse(p.date), v: p.value })).filter((p) => !isNaN(p.t)).sort((a, b) => a.t - b.t);
    const rap = r.recentAveragePrice;
    const wrap = el("div", { class: "sk-wrap" });
    const chartBox = el("div");
    const rangeInfo = el("div", { class: "muted" });
    // Start on the shortest range that actually has sales in it.
    const countSince = (days) => points.filter((p) => !days || p.t >= Date.now() - days * 86400000).length;
    let range = [30, 90, 365, 0].find((d) => countSince(d) >= 2) ?? 0;

    let deal = null;
    if (typeof lowest === "number" && rap) {
      const diff = (lowest - rap) / rap;
      const good = diff <= -0.05, bad = diff >= 0.15;
      deal = ["Lowest vs RAP", `${diff > 0 ? "+" : ""}${Math.round(diff * 100)}%`, good ? "Below average: good price" : bad ? "Well above average" : "Around average", good ? "good" : bad ? "bad" : "warn"];
    }

    function drawChart() {
      const cut = range ? Date.now() - range * 86400000 : 0;
      const pts = points.filter((p) => p.t >= cut);
      chartBox.replaceChildren(pts.length > 1 ? RS.sparkline(pts) : RS.empty("Not enough sales in this range."));
      if (pts.length > 1) {
        const vals = pts.map((p) => p.v);
        const first = pts[0].v, last = pts[pts.length - 1].v;
        const change = first ? (last - first) / first : 0;
        rangeInfo.textContent = `${pts.length} sale days · low R$ ${RS.fmt(Math.min(...vals))} · high R$ ${RS.fmt(Math.max(...vals))} · ${change >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(change * 100))}% over range`;
      } else rangeInfo.textContent = "";
    }

    wrap.append(
      el("h4", { text: "Resale" }),
      RS.tiles([
        ["RAP", `R$ ${RS.short(rap)}`, `R$ ${RS.fmt(rap)}`],
        typeof lowest === "number" ? ["Lowest now", `R$ ${RS.short(lowest)}`, `R$ ${RS.fmt(lowest)}`] : null,
        deal,
        ["Original", `R$ ${RS.fmt(r.originalPrice)}`],
        ["Resales", RS.short(r.sales), RS.fmt(r.sales)],
        r.assetStock ? ["Stock", RS.fmt(r.assetStock), r.numberRemaining != null ? `${RS.fmt(r.numberRemaining)} left` : null] : null,
      ]),
      el("div", { class: "spread" }, el("h4", { text: "Price history" }), RS.seg([[30, "30d"], [90, "90d"], [365, "1y"], [0, "All"]], range, (v) => { range = v; drawChart(); })),
      chartBox,
      rangeInfo
    );
    drawChart();
    return wrap;
  }

  const itemLoader = (id, { inline = false } = {}) => async (body) => {
    const me = RS.myId();
    const [d, fav, thumbs, owned] = await Promise.all([
      RS.getJson(`https://economy.roblox.com/v2/assets/${id}/details`),
      RS.getJson(`https://catalog.roblox.com/v1/favorites/assets/${id}/count`).catch(() => null),
      inline ? Promise.resolve(new Map()) : RS.thumbs("asset", [id], "150x150"),
      // How many copies you own (each limited copy is its own entry).
      me ? RS.getJson(`https://inventory.roblox.com/v1/users/${me}/items/Asset/${id}`, { tries: 1 }).then((x) => (x.data || []).length).catch(() => null) : Promise.resolve(null),
    ]);
    const cid = d.CollectiblesItemDetails || {};
    const limited = Boolean(d.IsLimited || d.IsLimitedUnique || cid.IsLimited);
    const price = d.IsForSale ? (d.PriceInRobux ? `R$ ${RS.fmt(d.PriceInRobux)}` : "Free") : limited ? "Resale only" : "Off sale";
    const pieces = [];
    if (!inline) {
      pieces.push(el("div", { class: "hero" },
        el("img", { class: "hero-img", src: thumbs.get(String(id)) || null, alt: "" }),
        el("div", { class: "hero-main" }, el("h2", { text: d.Name }), el("div", { class: "sub", text: `by ${d.Creator?.Name ?? "?"}` }),
          el("div", { class: "row" }, el("span", { class: "chip", text: ASSET_TYPES[d.AssetTypeId] || `Type ${d.AssetTypeId}` }), limited ? el("span", { class: "pill studio", text: d.IsLimitedUnique ? "Limited U" : "Limited" }) : null))));
    }
    pieces.push(
      RS.tiles([
        ["Price", price],
        owned != null ? ["You own", owned ? (owned > 1 ? `${owned} copies` : "Yes") : "No", null, owned ? "good" : null] : null,
        d.Sales ? ["Sold", RS.short(d.Sales), RS.fmt(d.Sales)] : null,
        typeof fav === "number" ? ["Favorites", RS.short(fav), RS.fmt(fav)] : null,
        inline ? ["Type", ASSET_TYPES[d.AssetTypeId] || `#${d.AssetTypeId}`] : null,
        ["Created", RS.date(d.Created)],
        ["Updated", RS.ago(d.Updated), RS.date(d.Updated)],
        limited && cid.TotalQuantity ? ["Quantity", RS.fmt(cid.TotalQuantity)] : null,
        limited && d.Remaining != null && d.Remaining > 0 ? ["Left new", RS.fmt(d.Remaining)] : null,
      ]),
      el("div", { class: "chips" },
        el("button", { class: "chip", onclick: () => RS.copy(id, "Asset ID copied") }, RS.icon("copy"), `Asset ${id}`),
        d.ProductId ? el("button", { class: "chip", onclick: () => RS.copy(d.ProductId, "Product ID copied") }, RS.icon("copy"), `Product ${d.ProductId}`) : null,
        el("button", { class: "chip", onclick: () => RS.copy(`https://www.roblox.com/catalog/${id}`, "Link copied") }, RS.icon("link"), "Copy link"),
        d.Creator?.CreatorTargetId ? el("a", { class: "chip", href: d.Creator.CreatorType === "Group" ? `/communities/${d.Creator.CreatorTargetId}` : `/users/${d.Creator.CreatorTargetId}/profile` }, RS.icon("user"), d.Creator.Name) : null)
    );
    body.replaceChildren(...pieces);
    if (limited) {
      const slot = el("div", {}, RS.skeleton(4));
      body.append(slot);
      try {
        slot.replaceChildren(await resaleBlock(id, cid.CollectibleLowestResalePrice));
      } catch (err) {
        slot.replaceChildren(el("div", { class: "muted", text: `No resale data (${err.message})` }));
      }
    }
  };

  const bundleLoader = (id, { inline = false } = {}) => async (body) => {
    const [d, thumbs] = await Promise.all([RS.getJson(`https://catalog.roblox.com/v1/bundles/${id}/details`), inline ? Promise.resolve(new Map()) : RS.thumbs("bundle", [id])]);
    const p = d.product || {};
    const assets = (d.items || []).filter((x) => x.type === "Asset");
    const grid = el("div", { class: inline ? "hscroll" : "grid" });
    const jobs = [];
    for (const a of assets) {
      const img = el("img", { alt: "" });
      jobs.push([a.id, img]);
      grid.append(el("a", { class: "gi", href: `/catalog/${a.id}`, title: a.name }, img, el("div", { class: "n", text: a.name }), el("div", { class: "muted", text: ASSET_TYPES[a.assetType] || "" })));
    }
    body.replaceChildren(
      inline ? null : el("div", { class: "hero" }, el("img", { class: "hero-img", src: thumbs.get(String(id)) || null, alt: "" }), el("div", { class: "hero-main" }, el("h2", { text: d.name }), el("div", { class: "sub", text: `by ${d.creator?.name ?? "?"}` }))),
      RS.tiles([["Price", p.isFree ? "Free" : p.isForSale ? `R$ ${RS.fmt(p.priceInRobux)}` : "Off sale"], ["Parts", String(assets.length)], ["Type", d.bundleType || "—"]]),
      el("div", { class: "chips" }, el("button", { class: "chip", onclick: () => RS.copy(id, "Bundle ID copied") }, RS.icon("copy"), `Bundle ${id}`)),
      el("h4", { text: "Included items" }),
      grid
    );
    RS.fillThumbs("asset", jobs);
  };

  const passLoader = (id, { inline = false } = {}) => async (body) => {
    const [d, thumbs] = await Promise.all([RS.getJson(`https://apis.roblox.com/game-passes/v1/game-passes/${id}/product-info`), inline ? Promise.resolve(new Map()) : RS.thumbs("pass", [id])]);
    const revenue = d.Sales && d.PriceInRobux ? Math.floor(d.Sales * d.PriceInRobux * 0.7) : null;
    body.replaceChildren(
      inline ? null : el("div", { class: "hero" }, el("img", { class: "hero-img", src: thumbs.get(String(id)) || null, alt: "" }), el("div", { class: "hero-main" }, el("h2", { text: d.Name }), el("div", { class: "sub", text: `by ${d.Creator?.Name ?? "?"}` }))),
      RS.tiles([
        ["Price", d.IsForSale ? (d.PriceInRobux ? `R$ ${RS.fmt(d.PriceInRobux)}` : "Free") : "Off sale"],
        d.Sales ? ["Sold", RS.short(d.Sales), RS.fmt(d.Sales)] : null,
        revenue ? ["Creator earned", `R$ ${RS.short(revenue)}`, "≈ sales × price × 70%"] : null,
        ["Created", RS.date(d.Created)],
        ["Updated", RS.ago(d.Updated), RS.date(d.Updated)],
      ]),
      el("div", { class: "chips" },
        el("button", { class: "chip", onclick: () => RS.copy(id, "Pass ID copied") }, RS.icon("copy"), `Pass ${id}`),
        d.ProductId ? el("button", { class: "chip", onclick: () => RS.copy(d.ProductId, "Product ID copied") }, RS.icon("copy"), `Product ${d.ProductId}`) : null)
    );
  };

  const badgeLoader = (id, { inline = false } = {}) => async (body) => {
    const me = RS.myId();
    const [b, thumbs, owned] = await Promise.all([
      RS.getJson(`https://badges.roblox.com/v1/badges/${id}`),
      inline ? Promise.resolve(new Map()) : RS.thumbs("badge", [id]),
      me ? RS.getJson(`https://badges.roblox.com/v1/users/${me}/badges/awarded-dates?badgeIds=${id}`).then((d) => d.data?.[0]?.awardedDate || null).catch(() => null) : Promise.resolve(null),
    ]);
    const st = b.statistics || {};
    const uni = b.awardingUniverse;
    body.replaceChildren(
      inline ? null : el("div", { class: "hero" }, el("img", { class: "hero-img", src: thumbs.get(String(id)) || null, alt: "" }), el("div", { class: "hero-main" }, el("h2", { text: b.displayName || b.name }), el("div", { class: "sub", text: uni?.name ? `from ${uni.name}` : "" }))),
      el("div", { class: "row" },
        me ? (owned ? el("span", { class: "pill ingame", text: `✓ You earned this ${RS.date(owned)}` }) : el("span", { class: "pill", text: "You don't have this yet" })) : null,
        b.enabled === false ? el("span", { class: "pill bad", text: "Disabled" }) : null,
        uni?.rootPlaceId ? RS.button(`Play ${uni.name || "game"}`, () => RS.join(uni.rootPlaceId), { icon: "play", small: true, variant: "green" }) : null),
      RS.tiles([
        ["Win rate", RS.pct(st.winRatePercentage), null, st.winRatePercentage < 0.01 ? "bad" : st.winRatePercentage > 0.3 ? "good" : "warn"],
        ["Awarded", RS.short(st.awardedCount), RS.fmt(st.awardedCount)],
        ["Yesterday", RS.short(st.pastDayAwardedCount), RS.fmt(st.pastDayAwardedCount)],
        ["Created", RS.date(b.created)],
      ]),
      el("div", { class: "chips" }, el("button", { class: "chip", onclick: () => RS.copy(id, "Badge ID copied") }, RS.icon("copy"), `Badge ${id}`), uni?.rootPlaceId ? el("a", { class: "chip", href: `/games/${uni.rootPlaceId}` }, RS.icon("external"), "Open game") : null)
    );
  };

  const LOADERS = {
    item: ["Item", "gem", itemLoader],
    bundle: ["Bundle", "gem", bundleLoader],
    gamepass: ["Game pass", "ticket", passLoader],
    badge: ["Badge", "award", badgeLoader],
  };

  RS.features.push({
    types: Object.keys(LOADERS),
    setting: "inlineCatalog",
    inline: (page) => {
      const [title, icon, loader] = LOADERS[page.type];
      RS.inline(`catalog-${page.type}`, {
        find: itemAnchor,
        where: "afterend",
        build: (c) => RS.inlineCard(c, `catalog-${page.type}`, title, loader(page.id, { inline: true }), { icon, skeleton: 4 }),
      });
    },
    panel: (page) => {
      const [title, icon, loader] = LOADERS[page.type];
      return [RS.card(`panel-${page.type}`, title, loader(page.id), { icon, skeleton: 6 })];
    },
  });
})();
