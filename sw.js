// Offline support for Skyrise and Rooftop Lantern. Pages load from the network first so updates show up
// right away, and fall back to the saved copy when there is no connection. Both games' files
// are saved when the service worker installs, so they work offline after the first visit.
const CACHE = "games-v130";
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
  "echo/art/clara.bin",
  "echo/art/clara.json",
  "echo/art/milo.bin",
  "echo/art/milo.json",
  "echo/art/downtown/awning.webp",
  "echo/art/downtown/boat.webp",
  "echo/art/downtown/cage_back.webp",
  "echo/art/downtown/cage_front.webp",
  "echo/art/downtown/car_blue.webp",
  "echo/art/downtown/car_cream.webp",
  "echo/art/downtown/car_red.webp",
  "echo/art/downtown/far0.webp",
  "echo/art/downtown/far1.webp",
  "echo/art/downtown/far2.webp",
  "echo/art/downtown/girl.webp",
  "echo/art/downtown/granny.webp",
  "echo/art/downtown/heron_blink.webp",
  "echo/art/downtown/heron_body.webp",
  "echo/art/downtown/heron_head.webp",
  "echo/art/downtown/home_lamp_D.webp",
  "echo/art/downtown/home_lamp_L.webp",
  "echo/art/downtown/hook.webp",
  "echo/art/downtown/hut_door.webp",
  "echo/art/downtown/hut_open.webp",
  "echo/art/downtown/kite.webp",
  "echo/art/downtown/lady.webp",
  "echo/art/downtown/lamp_D.webp",
  "echo/art/downtown/lamp_L.webp",
  "echo/art/downtown/lowwall.webp",
  "echo/art/downtown/man.webp",
  "echo/art/downtown/mitten.webp",
  "echo/art/downtown/postman.webp",
  "echo/art/downtown/ring.webp",
  "echo/art/downtown/room_dark.webp",
  "echo/art/downtown/room_lit.webp",
  "echo/art/downtown/sheet.webp",
  "echo/art/downtown/shirt.webp",
  "echo/art/downtown/sock.webp",
  "echo/art/downtown/street.webp",
  "echo/art/downtown/trousers.webp",
  "echo/art/downtown/tub.webp",
  "echo/art/downtown/van.webp",
  "echo/art/downtown/woman.webp",
  "echo/art/downtown/youth.webp",
  "echo/art/downtown/houses/h100_175_1_chimney_Hardware_10_D.webp",
  "echo/art/downtown/houses/h100_175_1_chimney_Hardware_10_L.webp",
  "echo/art/downtown/houses/h100_175_3_tank_Records_10_D.webp",
  "echo/art/downtown/houses/h100_175_3_tank_Records_10_L.webp",
  "echo/art/downtown/houses/h100_206_0_tank_Allnightdiner_10_D.webp",
  "echo/art/downtown/houses/h100_206_0_tank_Allnightdiner_10_L.webp",
  "echo/art/downtown/houses/h100_206_3_chimney_Bicycles_10_D.webp",
  "echo/art/downtown/houses/h100_206_3_chimney_Bicycles_10_L.webp",
  "echo/art/downtown/houses/h100_242_0_tank_Allnightdiner_10_D.webp",
  "echo/art/downtown/houses/h100_242_0_tank_Allnightdiner_10_L.webp",
  "echo/art/downtown/houses/h105_190_2_chimney_Records_10_D.webp",
  "echo/art/downtown/houses/h105_190_2_chimney_Records_10_L.webp",
  "echo/art/downtown/houses/h105_190_4_tank_Allnightdiner_10_D.webp",
  "echo/art/downtown/houses/h105_190_4_tank_Allnightdiner_10_L.webp",
  "echo/art/downtown/houses/h119_180_0_hatch_Laundry_10_D.webp",
  "echo/art/downtown/houses/h119_180_0_hatch_Laundry_10_L.webp",
  "echo/art/downtown/houses/h122_210_0_tank_Tailor_10_D.webp",
  "echo/art/downtown/houses/h122_210_0_tank_Tailor_10_L.webp",
  "echo/art/downtown/houses/h270_130_1_pond_Flowers_00_D.webp",
  "echo/art/downtown/houses/h270_130_1_pond_Flowers_00_L.webp",
  "echo/art/downtown/houses/h70_155_1_flat_Flowers_00_D.webp",
  "echo/art/downtown/houses/h70_155_1_flat_Flowers_00_L.webp",
  "echo/art/downtown/houses/h70_180_0_hatch_Laundry_00_D.webp",
  "echo/art/downtown/houses/h70_180_0_hatch_Laundry_00_L.webp",
  "echo/art/downtown/houses/h80_130_0_loft_Keyscut_00_D.webp",
  "echo/art/downtown/houses/h80_130_0_loft_Keyscut_00_L.webp",
  "echo/art/downtown/houses/h80_130_0_loft_Keyscut_01_D.webp",
  "echo/art/downtown/houses/h80_130_0_loft_Keyscut_01_L.webp",
  "echo/art/downtown/houses/h80_130_1_garden_Flowers_00_D.webp",
  "echo/art/downtown/houses/h80_130_1_garden_Flowers_00_L.webp",
  "echo/art/downtown/houses/h80_140_0_garden_Pharmacy_00_D.webp",
  "echo/art/downtown/houses/h80_140_0_garden_Pharmacy_00_L.webp",
  "echo/art/downtown/houses/h80_140_3_flat_Barber_00_D.webp",
  "echo/art/downtown/houses/h80_140_3_flat_Barber_00_L.webp",
  "echo/art/downtown/houses/h80_140_3_hatch_Barber_00_D.webp",
  "echo/art/downtown/houses/h80_140_3_hatch_Barber_00_L.webp",
  "echo/art/downtown/houses/h80_145_1_flat_Newspapers_00_D.webp",
  "echo/art/downtown/houses/h80_145_1_flat_Newspapers_00_L.webp",
  "echo/art/downtown/houses/h80_145_4_hatch_Clocks_00_D.webp",
  "echo/art/downtown/houses/h80_145_4_hatch_Clocks_00_L.webp",
  "echo/art/downtown/houses/h85_150_1_flat_Newspapers_00_D.webp",
  "echo/art/downtown/houses/h85_150_1_flat_Newspapers_00_L.webp",
  "echo/art/downtown/houses/h85_155_1_flat_Flowers_00_D.webp",
  "echo/art/downtown/houses/h85_155_1_flat_Flowers_00_L.webp",
  "echo/art/downtown/houses/h85_155_4_mast_Pharmacy_00_D.webp",
  "echo/art/downtown/houses/h85_155_4_mast_Pharmacy_00_L.webp",
  "echo/art/downtown/houses/h85_155_4_mast_Pharmacy_01_D.webp",
  "echo/art/downtown/houses/h85_155_4_mast_Pharmacy_01_L.webp",
  "echo/art/downtown/houses/h90_136_2_chimney_Tailor_00_D.webp",
  "echo/art/downtown/houses/h90_136_2_chimney_Tailor_00_L.webp",
  "echo/art/downtown/houses/h90_136_2_chimney_Tailor_01_D.webp",
  "echo/art/downtown/houses/h90_136_2_chimney_Tailor_01_L.webp",
  "echo/art/downtown/houses/h90_136_4_garden_Keyscut_00_D.webp",
  "echo/art/downtown/houses/h90_136_4_garden_Keyscut_00_L.webp",
  "echo/art/downtown/houses/h90_160_1_mast_Barber_00_D.webp",
  "echo/art/downtown/houses/h90_160_1_mast_Barber_00_L.webp",
  "echo/art/downtown/houses/h90_160_3_loft_Shoerepair_00_D.webp",
  "echo/art/downtown/houses/h90_160_3_loft_Shoerepair_00_L.webp",
  "echo/art/downtown/houses/h90_175_0_chimney_Laundry_11_D.webp",
  "echo/art/downtown/houses/h90_175_0_chimney_Laundry_11_L.webp",
  "echo/art/downtown/houses/h90_180_0_hatch_Laundry_10_D.webp",
  "echo/art/downtown/houses/h90_180_0_hatch_Laundry_10_L.webp",
  "echo/art/downtown/houses/h90_180_0_hatch_Laundry_11_D.webp",
  "echo/art/downtown/houses/h90_180_0_hatch_Laundry_11_L.webp",
  "echo/art/downtown/houses/h90_180_2_garden_Books_10_D.webp",
  "echo/art/downtown/houses/h90_180_2_garden_Books_10_L.webp",
  "echo/art/downtown/houses/h90_210_0_tank_Tailor_10_D.webp",
  "echo/art/downtown/houses/h90_210_0_tank_Tailor_10_L.webp",
  "echo/art/downtown/houses/h90_210_2_hatch_Shoerepair_10_D.webp",
  "echo/art/downtown/houses/h90_210_2_hatch_Shoerepair_10_L.webp",
  "echo/art/downtown/houses/h95_154_4_flat_Tailor_00_D.webp",
  "echo/art/downtown/houses/h95_154_4_flat_Tailor_00_L.webp",
  "echo/art/downtown/houses/home_D.webp",
  "echo/art/downtown/houses/home_L.webp",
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
