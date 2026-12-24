// Rooftop Lantern: loads and saves progress in the browser.
"use strict";

// ---------- Save ----------
const SAVE_KEY = "echo-save-v1";
// The save's shape is kept from the first versions of the game (old saves and backup codes
// still load): everything saved is kept, and settings, stats and daily are merged with defaults.
let save = {
  stars: [], best: [], muted: false, skin: 0, skinsSeen: 1,
  settings: { music: 0.6, sfx: 0.9, vibrate: true, stick: 1, contrast: false },
  stats: { lights: 0, moths: 0, songs: 0, clean: 0, quiet: 0, gloom: 0 },
  daily: { last: "", streak: 0, best: 0, stars: {} },
  ach: {},
};
{
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
    const s = JSON.parse(raw);
    if (s && Array.isArray(s.stars)) {
      for (const k of ["settings", "stats", "daily"]) if (s[k] && typeof s[k] === "object" && !Array.isArray(s[k])) save[k] = Object.assign(save[k], s[k]);
      for (const k in s) if (!["settings", "stats", "daily"].includes(k) && s[k] != null) save[k] = s[k];
    }
  } catch (e) {
    // A save cut off half-written (a full phone, the browser closed mid-write): the game
    // starts fresh, but the old text is kept once, so the progress in it can still be recovered.
    try { if (raw && localStorage.getItem(SAVE_KEY + "-broken") === null) localStorage.setItem(SAVE_KEY + "-broken", raw); } catch (e2) {}
  }
  // Numbers that went wrong in an old or edited save can't spread NaN through the screens.
  if (!Array.isArray(save.best)) save.best = [];
  save.glow = Math.max(0, Math.floor(+save.glow)) || 0;
}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} if (window.LUMEN_KEEP) { clearTimeout(persist.to); persist.to = setTimeout(keepNow, 1500); } }

// ---------- A second copy that outlives the app ----------
// The iPhone app keeps a small copy in the phone's keychain (window.LUMEN_KEEP, see tools/build-app.js), so a
// deleted app, or a new phone with iCloud Keychain on, can find your city again. Races against your own ghost
// stay behind: they are big, and the next run makes new ones. Apple doesn't promise the keychain outlives an app,
// so this is a safety net beside the phone's own backup and the save code, not instead of them.
const litIn = s => { const b = s && s.stages && s.stages.best; return b && typeof b === "object" ? Object.values(b).filter(q => q && q.stars > 0).length : 0; };
const keepText = () => { const c = Object.assign({}, save, { keptAt: Date.now() }); delete c.ghost; if (c.stages) c.stages = Object.assign({}, c.stages, { ghosts: {} }); return JSON.stringify(c); };
function keepNow() { clearTimeout(persist.to); if (window.LUMEN_KEEP && litIn(save)) try { window.LUMEN_KEEP.put(keepText()); } catch (e) {} }
// Only an empty city takes the copy back, so it can never replace progress you have here.
function keepBack(texts) {
  if (litIn(save)) return false; let best = null;
  for (const t of texts || []) try { const s = JSON.parse(t); if (s && Array.isArray(s.stars) && litIn(s) > (best ? litIn(best) : 0)) best = s; } catch (e) {}
  if (!best) return false;
  for (const k of ["settings", "stats", "daily"]) save[k] = Object.assign(save[k], best[k] || {});
  for (const k in best) if (!["settings", "stats", "daily"].includes(k) && best[k] != null) save[k] = best[k];
  save.cameBack = litIn(best); try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { return false; } return true;
}
if (window.LUMEN_KEEP) {
  if (litIn(save)) setTimeout(keepNow, 4000); else window.LUMEN_KEEP.get().then(r => { if (keepBack(r)) location.reload(); }).catch(() => {});
  document.addEventListener("visibilitychange", () => { if (document.hidden) keepNow(); });
}
// The first time the game opens, Reduce motion follows the phone's own accessibility setting.
if (save.settings.calm == null) {
  try { save.settings.calm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { save.settings.calm = false; }
}
