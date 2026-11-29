// RoSeraph: trade checker. Lists your trades with what each side is worth in RAP and whether you win or lose.
// Shown in the panel's Tools tab and on the Trades page (panel → Page).
(() => {
  "use strict";
  const { el } = RS;

  const KINDS = [["inbound", "Inbound"], ["outbound", "Outbound"], ["completed", "Completed"], ["inactive", "Inactive"]];
  const ROBUX_AFTER_FEE = 0.7; // Robux you receive in a trade arrive after Roblox's 30% fee

  const value = (offer) => (offer?.userAssets || []).reduce((a, x) => a + (x.recentAveragePrice || 0), 0);
  const names = (offer) => (offer?.userAssets || []).map((x) => `${x.name}${x.serialNumber ? ` #${x.serialNumber}` : ""} (R$ ${RS.fmt(x.recentAveragePrice || 0)})`);

  RS.tradesLoader = (start = "inbound") => async (body) => {
    const me = RS.myId();
    if (!me) {
      body.replaceChildren(RS.empty("Log in to check your trades."));
      return;
    }
    let kind = start;
    let run = 0;
    const list = el("div", { class: "list" });

    async function load() {
      const mine = ++run;
      list.replaceChildren(RS.skeleton(3));
      let trades;
      try {
        trades = (await RS.getJson(`https://trades.roblox.com/v1/trades/${kind}?limit=10&sortOrder=Desc`)).data || [];
      } catch (err) {
        list.replaceChildren(el("div", { class: "error" }, el("span", { text: err.message }), RS.button("Retry", load, { variant: "ghost", small: true, icon: "refresh" })));
        return;
      }
      if (mine !== run) return;
      if (!trades.length) {
        list.replaceChildren(RS.empty("No trades here."));
        return;
      }
      list.replaceChildren();
      const heads = [];
      for (const t of trades) {
        if (mine !== run) return;
        const img = el("img", { class: "th round", alt: "" });
        heads.push([t.user?.id, img]);
        const who = t.user?.displayName || t.user?.name || "Someone";
        const row = RS.li({ img, title: who, sub: `${RS.ago(t.created)} · checking values…`, href: "/trades" });
        list.append(row);
        try {
          const d = await RS.getJson(`https://trades.roblox.com/v1/trades/${t.id}`);
          const yours = (d.offers || []).find((o) => String(o.user?.id) === String(me)) || d.offers?.[0];
          const theirs = (d.offers || []).find((o) => o !== yours);
          const give = value(yours) + (yours?.robux || 0);
          const get = value(theirs) + Math.floor((theirs?.robux || 0) * ROBUX_AFTER_FEE);
          const diff = get - give;
          const pct = give ? diff / give : null;
          const tone = diff > 0 ? "ingame" : diff < 0 ? "bad" : "";
          const verdict = el("span", { class: `pill ${tone}`, text: pct == null ? "—" : `${diff >= 0 ? "+" : ""}${RS.pct(pct)}` });
          const next = RS.li({
            img,
            title: who,
            sub: `${RS.ago(t.created)} · give R$ ${RS.short(give)} · get R$ ${RS.short(get)}`,
            right: verdict,
            href: "/trades",
          });
          next.title = `You give:\n${names(yours).join("\n") || "nothing"}${yours?.robux ? `\n+ R$ ${RS.fmt(yours.robux)}` : ""}\n\nYou get:\n${names(theirs).join("\n") || "nothing"}${theirs?.robux ? `\n+ R$ ${RS.fmt(theirs.robux)} (R$ ${RS.fmt(Math.floor(theirs.robux * ROBUX_AFTER_FEE))} after fee)` : ""}`;
          row.replaceWith(next);
        } catch (err) {
          row.querySelector(".s").textContent = `${RS.ago(t.created)} · couldn't load (${err.message})`;
        }
        await RS.sleep(250); // go easy on Roblox's trade API
      }
      RS.fillThumbs("user", heads);
    }

    body.replaceChildren(
      RS.seg(KINDS, kind, (v) => { kind = v; load(); }),
      list,
      el("div", { class: "muted", text: "Values are RAP (Roblox's recent average price). Robux you receive count at 70% after Roblox's fee. Hover a trade to see every item." })
    );
    load();
  };

  RS.features.push({
    types: ["trades"],
    panel: () => [RS.card("trades-page", "Trade checker", RS.tradesLoader(), { icon: "chart", skeleton: 4 })],
  });
})();
