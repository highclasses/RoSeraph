// RoSeraph settings: one list drives the panel's Settings tab, the popup and the defaults.
// Saved values live in chrome.storage.sync and override these defaults.
globalThis.RS_SETTINGS = [
  // General
  { group: "General", key: "showButton", label: "Dove button on roblox.com", type: "toggle", def: true, popup: true },
  { group: "General", key: "panelSide", label: "Panel side", type: "select", def: "right", options: [["right", "Right"], ["left", "Left"]] },
  { group: "General", key: "panelWidth", label: "Panel width", type: "select", def: "normal", options: [["compact", "Compact"], ["normal", "Normal"], ["wide", "Wide"]] },
  { group: "General", key: "animations", label: "Animations", type: "toggle", def: true },

  // Tools added into Roblox's own pages
  { group: "On-page tools", key: "inlineGame", label: "Game pages (quick join, stats, servers, store, badges)", type: "toggle", def: true, popup: true },
  { group: "On-page tools", key: "inlineProfile", label: "Profiles (status, join, value, groups, past names)", type: "toggle", def: true, popup: true },
  { group: "On-page tools", key: "inlineCatalog", label: "Items, passes and badges (IDs, sales, resale)", type: "toggle", def: true },
  { group: "On-page tools", key: "inlineGroup", label: "Communities (games, visits, IDs)", type: "toggle", def: true },
  { group: "On-page tools", key: "groupHiddenGames", label: "Private experiences on community pages", type: "toggle", def: true },
  { group: "On-page tools", key: "inlineHome", label: "Home page (pinned and recent games)", type: "toggle", def: true },
  { group: "On-page tools", key: "liveStats", label: "Live players, visits, likes and favorites on game pages", type: "toggle", def: true, popup: true },
  { group: "On-page tools", key: "tileJoin", label: "Play buttons when hovering game tiles", type: "toggle", def: true, popup: true },
  { group: "On-page tools", key: "friendsInGame", label: "Friends playing this game (game pages)", type: "toggle", def: true },
  { group: "On-page tools", key: "mutualFriends", label: "Mutual friends and outfit cost (profiles)", type: "toggle", def: true },
  { group: "On-page tools", key: "inventoryRap", label: "RAP on limiteds in inventories and collections", type: "toggle", def: true },

  // Roblox site tweaks
  { group: "Site tweaks", key: "exactRobux", label: "Exact Robux in the top bar", type: "toggle", def: true, popup: true },
  { group: "Site tweaks", key: "navRap", label: "Your RAP next to Robux in the top bar", type: "toggle", def: true, popup: true },
  { group: "Site tweaks", key: "robuxUsd", label: "Dollar value when hovering Robux prices", type: "toggle", def: true },
  { group: "Site tweaks", key: "quickSwitcher", label: "Press Ctrl+K for the quick switcher", type: "toggle", def: true, popup: true },
  { group: "Site tweaks", key: "searchPreview", label: "Preview players and games while you type in Roblox's search", type: "toggle", def: true, popup: true },
  { group: "Site tweaks", key: "slashSearch", label: "Press / to jump to Roblox search", type: "toggle", def: true },
  { group: "Site tweaks", key: "streamerMode", label: "Streamer mode (blur Robux and your name)", type: "toggle", def: false, popup: true },
  { group: "Site tweaks", key: "hideAds", label: "Hide ad banners", type: "toggle", def: false },

  // Servers
  { group: "Servers", key: "serverPages", label: "Servers to load", type: "select", number: true, def: 3, options: [[1, "100"], [3, "300"], [5, "500"], [10, "1,000"]] },
  { group: "Servers", key: "serverSort", label: "Default sort", type: "select", def: "players-asc", options: [["players-asc", "Fewest players"], ["players-desc", "Most players"], ["ping-asc", "Lowest ping"]] },
  { group: "Servers", key: "serverFaces", label: "Show player faces", type: "toggle", def: true },
  { group: "Servers", key: "joinMethod", label: "Join with", type: "select", def: "auto", options: [["auto", "Roblox launcher"], ["link", "roblox:// link"]] },

  // Friends & saved
  { group: "Friends & saved", key: "friendAlerts", label: "Notify me when starred friends start playing", type: "toggle", def: true, popup: true },
  { group: "Friends & saved", key: "onlineAlerts", label: "Also notify me when starred players come online", type: "toggle", def: false },
  { group: "Friends & saved", key: "updateAlerts", label: "Notify me when pinned games update", type: "toggle", def: true, popup: true },
  { group: "Friends & saved", key: "trackRecent", label: "Remember games I visit", type: "toggle", def: true },
];

globalThis.RS_DEFAULTS = Object.fromEntries(globalThis.RS_SETTINGS.map((s) => [s.key, s.def]));
