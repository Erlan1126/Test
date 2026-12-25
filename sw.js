// Offline support for Skyrise and Rooftop Lantern. Pages load from the network first so updates show up
// right away, and fall back to the saved copy when there is no connection. Both games' files
// are saved when the service worker installs, so they work offline after the first visit.
const CACHE = "games-v129";
const CORE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "echo.html",
  "echo.webmanifest",
  "echo-icon.svg",
  "echo-icon-192.png",
  "echo-icon-512.png",
  "echo-apple-touch-icon.png",
  "echo/diag.js",
  "echo/core.js",
  "echo/save.js",
  "echo/audio.js",
  "echo/city.js",
  "echo/look.js",
  "echo/hero.js",
  "echo/cast.js",
  "echo/scenes.js",
  "echo/places.js",
  "echo/water.js",
  "echo/harbour.js",
  "echo/downtown.js",
  "echo/nell.js",
  "echo/art/nell.bin",
  "echo/art/nell.json",
  "echo/art/milo.bin",
  "echo/art/milo.json",
  "echo/art/downtown/awning.webp",
  "echo/art/downtown/boat.webp",
  "echo/art/downtown/cage_back.webp",
  "echo/art/downtown/cage_front.webp",
  "echo/art/downtown/car_blue.webp",
  "echo/art/downtown/h825D.webp",
  "echo/art/downtown/h825L.webp",
  "echo/art/downtown/h862D.webp",
  "echo/art/downtown/h862L.webp",
  "echo/art/downtown/h899D.webp",
  "echo/art/downtown/h899L.webp",
  "echo/art/downtown/h936D.webp",
  "echo/art/downtown/h936L.webp",
  "echo/art/downtown/heron_blink.webp",
  "echo/art/downtown/heron_body.webp",
  "echo/art/downtown/heron_head.webp",
  "echo/art/downtown/hook.webp",
  "echo/art/downtown/kite.webp",
  "echo/art/downtown/lamp_D.webp",
  "echo/art/downtown/lamp_L.webp",
  "echo/art/downtown/lowwall.webp",
  "echo/art/downtown/man.webp",
  "echo/art/downtown/mitten.webp",
  "echo/art/downtown/ring.webp",
  "echo/art/downtown/room_dark.webp",
  "echo/art/downtown/room_lit.webp",
  "echo/art/downtown/sheet.webp",
  "echo/art/downtown/shirt.webp",
  "echo/art/downtown/sock.webp",
  "echo/art/downtown/street.webp",
  "echo/art/downtown/trousers.webp",
  "echo/art/downtown/van.webp",
  "echo/art/downtown/woman.webp",
  "echo/art/harbour/art.js",
  "echo/art/harbour/boat.webp",
  "echo/art/harbour/boat_warm.webp",
  "echo/art/harbour/rock0.webp",
  "echo/art/harbour/rock0_warm.webp",
  "echo/art/harbour/rock1.webp",
  "echo/art/harbour/rock1_warm.webp",
  "echo/art/harbour/rock2.webp",
  "echo/art/harbour/rock2_warm.webp",
  "echo/art/harbour/ship.webp",
  "echo/art/harbour/ship_warm.webp",
  "echo/art/harbour/light.webp",
  "echo/art/harbour/light_warm.webp",
  "echo/art/harbour/light_glow.webp",
  "echo/run.js",
  "echo/swing.js",
  "echo/swing2d.js",
  "echo/stages.js",
  "echo/progress.js",
  "echo/ui.js",
  "echo/fonts/jost.woff2",
];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Fonts rarely change: serve the saved copy and refresh it in the background.
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const saved = await cache.match(req);
        const fresh = fetch(req).then(res => { cache.put(req, res.clone()); return res; }).catch(() => saved);
        return saved || fresh;
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      })
      // Challenge links (?beat=...) fall back to the saved game page.
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("./")))
  );
});
