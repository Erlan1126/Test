/** Runs fn `ms` after the 3D scene is first on screen (body.scene-ready), or `ms` from now
 *  when it already is, or when the game draws without 3D (no body.webgl).
 *
 *  Start-up moments in town (the rank celebration's camera visit, the scrapbook's first
 *  picture) used to count from the moment the town opened, which on a slow phone was still
 *  behind the splash: the camera flew to a landmark nobody saw, and the picture forced a
 *  whole extra draw of the town (seconds on an old phone) before the first frame was shown. */
export function afterScene(ms: number, fn: () => void): void {
  const b = typeof document !== "undefined" ? document.body : null;
  const up = () => !b || !b.classList.contains("webgl") || b.classList.contains("scene-ready");
  if (up()) { setTimeout(fn, ms); return; }
  const obs = new MutationObserver(() => {
    if (!up()) return;
    obs.disconnect();
    setTimeout(fn, ms);
  });
  obs.observe(b!, { attributes: true, attributeFilter: ["class"] });
}
