# RoSeraph

All-in-one Roblox helper for Brave (and any Chromium browser: Chrome, Edge, Opera). Version 0.7.0.

## Install (with automatic updates)

Open **PowerShell** (Start menu → type `powershell` → Enter), paste this and press Enter. No admin needed.

```powershell
irm https://raw.githubusercontent.com/highclasses/RoSeraph/main/install.ps1 | iex
```

**Already have RoSeraph loaded in Brave from a folder?** The installer finds that folder and updates it in place, so your settings, pins and starred players stay. Then just press the reload arrow on RoSeraph in `brave://extensions` once, and you're done (skip the steps below).

Otherwise it downloads RoSeraph to `%LOCALAPPDATA%\RoSeraph\extension` and adds a Windows task that checks GitHub for a new version every hour. Then, once, in Brave:

1. Open `brave://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and choose `%LOCALAPPDATA%\RoSeraph\extension` (the installer copies the full path, so just paste it)
4. Click the puzzle-piece icon in the toolbar and pin **RoSeraph**

From then on, new versions download by themselves. RoSeraph reloads itself within a minute and shows a "RoSeraph updated" notification; refresh any open Roblox tabs. To update right away, run `%LOCALAPPDATA%\RoSeraph\update.ps1`. What happened is logged in `%LOCALAPPDATA%\RoSeraph\update.log`.

To remove it: remove RoSeraph in `brave://extensions`, then run
`irm https://raw.githubusercontent.com/highclasses/RoSeraph/main/uninstall.ps1 | iex`

## Publishing an update

Raise `"version"` in `manifest.json` (for example 0.7.0 → 0.7.1), commit and push to `main`. Installs only pick up a change when the version goes up. An unpacked copy loaded straight from a working folder also reloads itself when its version goes up.

## On the page itself

RoSeraph adds its tools straight into Roblox's pages, styled like Roblox's own UI (white/dark to match your Roblox theme, Roblox blue buttons, no extra backgrounds). Each group can be turned off in Settings → On-page tools.

| Page | What gets added |
|---|---|
| Game page | A button row under **Play**: *Smallest server*, *Best ping*, *Random*, *Server hop* (any server but the one you're in), *All servers*, *Pin*, *Dashboard* (on games you made), copy link. Under the About stats: more experiences from the same creator. Extra rows in the stats list (like ratio, likes / dislikes, place ID, universe ID). In the **Servers** tab: a server browser with sort, minimum free slots, player faces (when logged in), per-server Join and copy-link. In the **Store** tab: every game pass with price, including off-sale ones Roblox hides, and every **developer product** (the in-game purchases), each with a For sale / Off sale filter and search. Above **Badges**: owned / missing and rarity. |
| Game page (live) | Active players, Visits (exact), Favorites, likes and dislikes update every 10 seconds. *Updated* shows the exact time (like Nov 25, 8:47:12 PM) with a *3m 12s ago* line that ticks every second, and you get a message if the game updates while you're on the page. The digits roll to the new value, and when a number goes up it flashes green with a small *+N*. A green dot next to *Active* shows it's live. Pauses while the tab is in the background. |
| Game page, badges (signed in) | *Your badges* (for example 12 / 40, 30%) in the About stats, and a green *✓ Earned (date)* tag on every badge you own. On games you made: *Dashboard* and *Edit in Studio* buttons. |
| Friends page (your own) | **Friend requests** with account age, mutual friends, a *New* tag for accounts under 30 days old, Accept / Decline, filters (New accounts, No mutuals) and *Decline these* in bulk. **Remove friends**: tick friends (or *Pick shown* after filtering: Offline now, Not starred), then *Unfriend N*. It asks first, removes them one at a time and can be stopped. The same age and mutuals show under each card on Roblox's Friend Requests page. |
| Game tiles everywhere (home, charts, search, profiles, communities) | Hover a tile: **Play** joins straight away, the small button joins the smallest server. No need to open the game page. |
| Game page, Servers tab (signed in) | **Friends in this game**, with Join buttons when their privacy allows |
| Shared server link (`/games/start?placeId=…&gameInstanceId=…`) | One-click join |
| Profile page | One row of chips under the header: status (last online, *Join them* when their privacy allows), account age, user ID, past names, RAP, Premium, star and copy-link. Below it one **Insights** section with tabs: Limiteds, Communities, Experiences, Wearing (outfit cost, copy item IDs, full-size avatar), Mutual friends. Your own profile skips Join and Star. |
| Inventory / profile collections | **RAP** under every limited they own (and ×copies) |
| Catalog item / bundle | Item facts, how many copies you own, resale stats (RAP, lowest price, *lowest vs RAP* deal check), price-history chart with 30d / 90d / 1y / All |
| Game pass / badge | Price, sales and estimated creator earnings / win rate and holders |
| Community page | Members, experiences, total visits, joining, your role and rank, members per role, owner, their games with Play buttons. A **Private experiences** card lists the experiences the community owns that aren't public (name, visits, last update). |
| Home page | Pinned games and recently played |

**Top bar:** exact Robux balance (12,345 instead of 12K) and your total **RAP** next to it.
**Robux prices:** hover any Robux price to see roughly what it costs in dollars and its DevEx value.
**Search preview:** while you type in Roblox's search bar, a card under the suggestions shows the player with that username (past usernames find their account now, marked *was @oldname*) with friends, followers, account age, status and *Join* when their privacy allows, and the matching experience with players, like % and *Play* / *Smallest*.

**Keyboard:** `/` jumps to Roblox's search box; Alt+A opens the panel; **Ctrl+K** opens the quick switcher (pinned and recent games, starred players, go to a profile by username, open any ID, search experiences / players / marketplace / communities, server hop, streamer mode and more).
**Streamer mode:** blurs your username, display name and user ID everywhere they appear (page text, menus, search boxes, the tab title, RoSeraph's own panels), plus your Robux and RAP.
**Site tweaks:** hide ads.

## The panel (dove button or Alt+A)

Same plain Roblox look as the on-page tools, following Roblox's light / dark theme. The toolbar popup follows your system's light / dark setting.

| Tab | What's in it |
|---|---|
| Page | The tools for the page you're on |
| Friends | Where your friends are, search, Online / Everyone / Starred, join buttons Also Friend requests and Remove friends (see above). |
| Tools | Look up any player / game / item / community / badge / pass; your account (Robux, RAP, Robux in, spent and pending over 30 days); **export transactions** (purchases, sales, Robux bought, Premium, group payouts to a .csv file); **trade checker** (inbound / outbound / completed / inactive trades with each side's RAP and your win or loss in %); Robux ↔ USD and DevEx calculator; join by job ID |
| Saved | Pinned games, starred players, recently played |
| Settings | Every setting, plus reset / clear history, and **Back up / Restore** (pins, starred players, history and settings to a file) |

## Toolbar popup

Search (player, game, item, community), starred players with live status, pinned games, quick settings.

## Alerts

**Pinned games:** every 10 minutes RoSeraph checks your pinned games and notifies you when one gets updated.

**Starred players:** optionally also a notification when one comes online. Star a player (on their profile or in the Friends tab) and RoSeraph checks every minute while Brave is open. When they join a game you get a notification with **Join them** and **Open profile**, and the toolbar badge shows how many starred players are in game. Needs you to be signed in to Roblox.

## Files

```
manifest.json             extension definition (Manifest V3)
background.js             presence checks, notifications, toolbar badge
shared/settings.js        every setting and its default
content/core.js           Roblox API helpers, page detection, storage
content/ui.js             styles, components, panel, on-page mounting
content/features-*.js     game, user, catalog, community/home tools
content/features-extra.js tile play buttons, RAP, dollar values, / search
content/tabs.js           panel tabs
content/tweaks.js         exact Robux, streamer mode, ad hiding
content/main.js           start-up, URL watching, shortcuts
content/main-world.js     runs in the page so it can call Roblox's game launcher
popup/                    toolbar popup
icons/                    dove logo
```

## Notes

- Roblox **rate limits** the server-list API, mostly per IP address and more strictly when you're logged out. RoSeraph pauses between pages, retries with growing delays, keeps partial results and caches the list for a minute.
- "Ping" in the server list is the average ping of the players already in that server, not your ping to it.
- Everything uses Roblox's own web APIs, signed in as you in your browser. RoSeraph sends nothing anywhere else.
- Roblox changes its site often. If an on-page tool stops showing, the element it attaches to probably moved; the panel still works.
