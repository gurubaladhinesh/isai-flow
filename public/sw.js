// Isai Flow service worker.
//
// Deliberately small: it caches nothing, so the site can never get stuck on
// an old version. It exists so every browser treats the site as an
// installable app (Samsung Internet and some others still require a service
// worker with a fetch handler), and so opening the app without a connection
// shows a friendly page instead of the browser's error.
//
// Audio streams and API calls are never touched: only page navigations are
// handled, and only when the network fails.

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b1210">
<title>Offline – Isai Flow</title>
<style>
  html, body { height: 100%; margin: 0; }
  body { display: flex; align-items: center; justify-content: center; background: #0b1210; color: #e8f1ed;
         font-family: system-ui, sans-serif; text-align: center; padding: 24px; box-sizing: border-box; }
  .logo { width: 64px; height: 64px; margin: 0 auto 20px; border-radius: 18px; background: #12352d; color: #5eead4;
          display: flex; align-items: center; justify-content: center; font-size: 30px; }
  h1 { font-size: 20px; margin: 0 0 8px; }
  p { color: #8fa39b; margin: 0 0 24px; max-width: 320px; }
  button { background: #2bb39a; color: #04110e; border: 0; border-radius: 999px; padding: 12px 24px;
           font-size: 15px; font-weight: 600; cursor: pointer; }
</style>
</head>
<body>
  <main>
    <div class="logo">இ</div>
    <h1>You're offline</h1>
    <p>Live radio needs an internet connection. Connect to Wi-Fi or mobile data and try again.</p>
    <button type="button" onclick="location.reload()">Try again</button>
  </main>
</body>
</html>`;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(OFFLINE_HTML, {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    ),
  );
});
