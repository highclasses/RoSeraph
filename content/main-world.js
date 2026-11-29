// Runs in the page's own JavaScript world so it can use Roblox's game launcher.
// It only listens for "join" requests posted by content.js and validates them first.
(() => {
  if (window.__aioMainWorld) return;
  window.__aioMainWorld = true;

  const PLACE_ID = /^\d{1,20}$/;
  const SERVER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const msg = event.data;
    if (!msg || msg.__rs !== "join") return;

    const placeId = String(msg.placeId || "");
    const gameId = msg.gameId ? String(msg.gameId) : null;
    if (!PLACE_ID.test(placeId)) return;
    if (gameId && !SERVER_ID.test(gameId)) return;

    if (msg.method !== "link") {
      try {
        const launcher = window.Roblox && window.Roblox.GameLauncher;
        if (launcher) {
          if (gameId && typeof launcher.joinGameInstance === "function") {
            launcher.joinGameInstance(Number(placeId), gameId);
            return;
          }
          if (!gameId && typeof launcher.joinMultiplayerGame === "function") {
            launcher.joinMultiplayerGame(Number(placeId));
            return;
          }
        }
      } catch (err) {
        console.warn("[AIO] Roblox launcher failed, using link instead", err);
      }
    }

    const url = gameId
      ? `roblox://experiences/start?placeId=${placeId}&gameInstanceId=${gameId}`
      : `roblox://experiences/start?placeId=${placeId}`;
    location.href = url;
  });
})();
