// Rooftop Lantern: the sound. Real instruments, recorded sounds and sounds we made by hand (echo/snd/); no beeps.
// Where each sound comes from, and its licence: echo/snd/LICENCES.txt. The files are made by tools/sound/.
"use strict";

let AC = null, master = null, sfxBus = null, musicBus = null, musicDuck = null, muted = false;   // (an old mute flag from the cave game is ignored: the volume sliders control sound)
const SND = { b: {}, last: {}, seed: 77, map: null, beds: null, lit: 0, stepT: 0, flapT: -1, cue: 0, runRef: null, fell: -9, sec: {}, want: false, on: null, spot: 0 };
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); sfxBus = AC.createGain(); musicBus = AC.createGain(); musicDuck = AC.createGain();
      sfxBus.connect(master); musicBus.connect(musicDuck); musicDuck.connect(master); master.connect(AC.destination);
      applyVolumes(); SND.ready = sndLoad(); setInterval(musicTick, 60);
    } catch (e) { AC = null; }
  }
  // iPhones can leave the sound "interrupted" after a call or an alarm: any touch brings it back.
  if (AC && (AC.state === "suspended" || AC.state === "interrupted")) AC.resume().catch(() => {});
}
// In the background the sound sleeps (no battery spent on silence); it wakes when you come back.
document.addEventListener("visibilitychange", () => {
  if (!AC) return;
  if (document.hidden) AC.suspend().catch(() => {}); else AC.resume().catch(() => {});
});
function applyVolumes() {
  if (!AC) return;
  master.gain.value = muted ? 0 : 1.5;
  sfxBus.gain.value = save.settings.sfx * 0.8;
  musicBus.gain.value = save.settings.music * 0.6;
}

// ---------- Loading ----------
// Sounds are unpacked at 24 kHz: they hold nothing above that, and it halves the memory they take on a phone.
const NOTE_KEYS = [66, 69, 72, 75, 78, 81, 84, 87];
const SND_FILES = ["city", "wind", "rush", "lamp", "door", "mitten", "kite", "boat", "ui", ...[["creak", 6], ["flap", 6], ["hook", 5], ["flame", 4], ["tap", 2], ["step", 6], ["land", 2]].flatMap(([n, k]) => Array.from({ length: k }, (_, i) => n + i)), ...["harp", "gtr", "cel"].flatMap(n => NOTE_KEYS.map(p => n + p))];
let decoder = null;
async function sndGet(name) {
  const r = await fetch("echo/snd/" + name + ".mp3"); if (!r.ok) throw new Error("sound " + name + " " + r.status);
  const a = await r.arrayBuffer();
  if (!decoder) { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; try { decoder = new O(1, 1, 24000); } catch (e) { decoder = AC; } }
  return new Promise((ok, no) => { const p = decoder.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); });
}
// A sound that can't be loaded is simply silent; the game never waits for it.
async function sndLoad() {
  if (typeof fetch !== "function") return;
  try { SND.map = await (await fetch("echo/snd/downtown.json")).json(); } catch (e) { return; }
  await Promise.all([section(0), ...SND_FILES.map(n => sndGet(n).then(b => { SND.b[n] = b; }, () => {}))]);
}

// ---------- One sound ----------
const sRnd = () => (SND.seed = (SND.seed * 16807) % 2147483647) / 2147483647;
// One sound. Names that end in * pick a different take each time, never the same one twice in a row.
function hit(name, vol = 0.5, o = {}) {
  if (!AC) return;
  if (name.endsWith("*")) { const k = name.slice(0, -1), n = o.n, l = SND.last[k]; let i = Math.floor(sRnd() * n); if (i === l) i = (i + 1) % n; SND.last[k] = i; name = k + i; }
  const b = SND.b[name]; if (!b) return;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (o.pure ? 1 : 0.95 + 0.1 * sRnd()); g.gain.value = vol; let out = g; s.connect(g);
  if (o.low) { const f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.low; g.connect(f); out = f; }
  if (o.pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = o.pan; out.connect(p); out = p; }
  out.connect(o.music ? musicBus : sfxBus); s.start(AC.currentTime + (o.at || 0));
}
const flapHit = (v, o) => { if (AC && AC.currentTime - SND.flapT > 0.22) { SND.flapT = AC.currentTime; hit("flap*", v * 1.25, { n: 6, ...o }); } };

// ---------- Music ----------
// "The way home": one tune of 48 bars (1 min 55 s) in six parts that always run together. Lighting lamps lets the parts in one by one.
// It is stored in six sections of 8 bars, each with its own ringing-out, so only the section playing and the next one sit in memory.
const music = { on: false, layers: 0, intensity: 0, district: null, grow: 0, lv: 0 };
const PARTS = ["piano", "guitar", "bass", "strings", "clarinet", "top"], PART_VOL = [1, 0.95, 0.9, 1, 1, 1], SECTION = () => SND.map.bar * 8;
// How many parts play over the piano, 0 to 5.
const musicLevel = () => Math.max(Math.min(5, Math.floor((music.grow || 0) * 5 + 0.001)), music.layers >= 3 ? 3 : 0);
function section(k) {
  if (!SND.sec[k]) { const S = SND.sec[k] = { buf: null }; S.p = Promise.all(PARTS.map(n => (SND.map.rest || []).includes(n + k) ? null : sndGet("m_" + n + k).catch(() => null))).then(b => { S.buf = b; }); }
  return SND.sec[k].p;
}
function bandStart() {
  if (!AC || !SND.map || SND.on) return; const S = SND.sec[SND.spot]; if (!S || !S.buf) { section(SND.spot); return; }
  const bus = AC.createGain(); bus.connect(musicBus);
  SND.on = { bus, t0: AC.currentTime + 0.3, n: SND.spot, first: SND.spot, src: [], g: PARTS.map((n, i) => { const g = AC.createGain(); g.gain.value = i ? 0 : 1; let out = g; if (n === "clarinet" && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = 0.3; g.connect(p); out = p; } out.connect(bus); return g; }) };
  bandNext();
}
// Queue the next section a few seconds early, and let go of the ones already played.
function bandNext() {
  const O = SND.on, N = SND.map.sections, L = SECTION(), at = O.t0 + (O.n - O.first) * L - SND.map.pre, now = AC.currentTime, k = O.n % N;
  if (at - now > L - 2) return;
  const S = SND.sec[k]; if (!S || !S.buf) { section(k); return; }
  if (at - now > 4) return;
  const late = Math.max(0, now + 0.02 - at);
  if (late < L) S.buf.forEach((b, i) => { if (!b || late >= b.duration) return; const s = AC.createBufferSource(); s.buffer = b; s.connect(O.g[i]); s.start(at + late, late); O.src.push(s); s.onended = () => { O.src = O.src.filter(q => q !== s); }; });
  O.n++; for (const q of Object.keys(SND.sec)) if (+q !== 0 && +q !== k && +q !== O.n % N && SND.sec[q].buf) delete SND.sec[q];
}
function bandStop(sec = 1.2) {
  const O = SND.on; if (!O) return; SND.on = null; const t = AC.currentTime; O.bus.gain.setTargetAtTime(0, t, sec / 3);
  O.src.forEach(s => { try { s.stop(t + sec * 1.5); } catch (e) {} }); setTimeout(() => O.bus.disconnect(), sec * 1500 + 200);
}
function musicStart(seed, layers) {
  music.layers = layers; music.intensity = 0; music.grow = 0; music.lv = 0; music.on = true;
  // back from a pause: carry on near where the tune was; a new try starts it from the top
  const R = typeof run !== "undefined" ? run : null; if (!(R && R === SND.pausedRun && R.t > 1)) SND.spot = 0; SND.pausedRun = null;
  if (AC) { bandStop(0.3); bandStart(); }
}
function musicStop() {
  music.on = false; if (!AC) return;
  if (SND.on && SND.map) { SND.spot = (SND.on.first + Math.max(0, Math.floor((AC.currentTime - SND.on.t0) / SECTION()))) % SND.map.sections; SND.pausedRun = typeof run !== "undefined" ? run : null; }
  bandStop();
}
// A fall: only the piano stays, softly; the others come back as the next try goes well.
function musicFall() { music.grow = 0; music.lv = 0; if (AC) SND.fell = AC.currentTime; }
// The chord the band is on right now, as piano keys from low to high.
const barNow = () => SND.on ? Math.max(0, AC.currentTime - SND.on.t0) / SND.map.bar + SND.on.first * 8 : 0;
const chordNow = () => SND.map ? SND.map.chords[Math.floor(barNow()) % SND.map.bars] : [];
// A note waits for the next eighth when that is so close (under 0.075 s) that it still feels like your own timing.
const toEighth = () => { if (!SND.on) return 0; const e = SND.map.bar / 6, w = e - ((AC.currentTime - SND.on.t0 + 1000 * SND.map.bar) % e); return w < 0.075 ? w : 0; };
const pluck = (inst, i, vol, at = 0) => { const c = chordNow().filter(p => p >= 66); if (!c.length) return; const p = c[Math.max(0, Math.min(c.length - 1, i))], k = NOTE_KEYS.reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a); hit(inst + k, vol, { at, pure: true, rate: Math.pow(2, (p - k) / 12), music: true }); };
// The phrase your grabs play grows with the district: four notes at first, all eight at ten relit homes.
const grabPhraseLen = () => { const D = music.district; if (!D || typeof districtHomes !== "function") return 8; try { return Math.min(8, 4 + Math.ceil(districtHomes(D.amb | 0) * 0.4)); } catch (e) { return 8; } };
function musicTick() {
  if (!AC || AC.state !== "running") return; const t = AC.currentTime, R = typeof run !== "undefined" ? run : null, T = R && R.town;
  if (R !== SND.runRef) { SND.runRef = R; SND.cue = 0; SND.lit = R ? R.lit || 0 : 0; }
  if (music.on && !SND.on) bandStart(); if (SND.on) bandNext(); airSound(R);
  // how full the band is, 0 to 5: the lamps she has lit, held back while she is making mistakes
  if (SND.on) {
    const all = T && T.houses ? T.houses.length : 0, lamps = all && R.stageLen ? Math.min(1, (R.lit || 0) / 32) : null, k = 5 * (lamps == null ? music.grow || 0 : Math.min(lamps, (music.grow || 0) + 0.25));
    let w = [1, k, k - 1, k - 2, k - 3, k - 4].map(v => Math.max(0, Math.min(1, v))), tc = 0.8;
    if (R && R.cleared && R.homeAt == null) { w[2] *= 0.3; w[4] *= 0.4; tc = 0.5; }
    if (R && R.homeAt != null) { const a = R.t - R.homeAt, E = T && T.end, back = E && E.back != null; w = a < 2.4 ? [1, 0.6, 0, 1.25, 0, 0.7] : back ? [1, 0.7, 0.35, 1.1, 0.7, 1] : [0.85, 0, 0, 0.42, 0, 0]; tc = a < 2.4 ? 0.35 : 1.1; }
    if (t - SND.fell < 1.6) { w = [0.45, 0, 0, 0, 0, 0]; tc = 0.12; }
    SND.on.g.forEach((g, i) => g.gain.setTargetAtTime(w[i] * PART_VOL[i], t, tc));
  }
  if (R && !R.attract && !R.paused) {
    // every lamp she lights catches with a small breath of flame
    const n = (R.lit || 0) - SND.lit; if (n > 0) for (let i = 0; i < Math.min(2, n); i++) hit("flame*", 0.55 - 0.15 * i, { n: 4, at: 0.05 + 0.16 * i, pan: i ? 0.35 : -0.1 }); SND.lit = R.lit || 0;
    // boots on the tiles while she runs
    const sp = Math.hypot(R.vx || 0, R.vy || 0); if (R.roof && !R.cleared && sp > 3 && t - SND.stepT > Math.max(0.17, 3.6 / sp)) { SND.stepT = t; hit("step*", 0.42, { n: 6 }); }
    // home: the door, his mother's steps, the boy running to her, and the hug
    if (T && T.end && R.homeAt != null) { const a = R.t - R.homeAt, off = T.end.off, cues = [[1.0, () => hit("door", 0.5, { pan: 0.35 })], [1.5, () => hit("step*", 0.2, { n: 6, pan: 0.35, low: 1600 })], [1.85, () => hit("step*", 0.17, { n: 6, pan: 0.3, low: 1600 })], [off + 0.05, () => hit("flap*", 0.22, { n: 6, low: 1500 })], ...[0.42, 0.6, 0.78, 0.96].map(d => [off + d, () => hit("step*", 0.18, { n: 6, rate: 1.35, pan: 0.15 })]), [off + 1.15, () => hit("mitten", 0.4, { pan: 0.2 })]]; while (SND.cue < cues.length && a >= cues[SND.cue][0]) cues[SND.cue++][1](); }
  }
}
// ---- the air and the street: always there, in the menus too, quieter or louder with where she is
function airSound(R) {
  if (!AC || !SND.b.city || !SND.b.wind || !SND.b.rush) return; const t = AC.currentTime;
  if (!SND.beds) SND.beds = ["city", "wind", "rush"].map(n => { const s = AC.createBufferSource(), g = AC.createGain(); const b = SND.b[n]; s.buffer = b; s.loop = true; s.loopStart = 0.2; s.loopEnd = 0.2 + SND.map.loops[n]; g.gain.value = 0; s.connect(g); g.connect(sfxBus); s.start(t, n === "city" ? 2 : 0.2); return g.gain; });
  const live = R && !R.paused && !R.attract, h = live ? Math.max(0, Math.min(1, (R.py || 0) / 45)) : 0.5, k = live && R.mode3 && !R.over && R.homeAt == null ? Math.max(0, Math.min(1, (Math.hypot(R.vx, R.vy) - 13) / 22)) : 0;
  const v = [0.34 - 0.18 * h, 0.13 + 0.12 * h, 0.46 * Math.pow(k, 1.5)]; SND.beds.forEach((g, i) => g.setTargetAtTime(v[i], t, i === 2 ? 0.11 : 0.5));
}

// ---------- Everything you do ----------
const GRABS = [1, 3, 2, 4, 3, 5, 4, 2];
const sfx = {
  grab(i = 0) { hit("hook*", 0.40, { n: 5 }); pluck("harp", GRABS[i % grabPhraseLen()], 1.1, toEighth()); },
  perfect(n = 1) { const i = GRABS[(n - 1) % 8]; pluck("gtr", i + 1, 0.5, 0.03 + toEighth()); if (n % 4 === 0) pluck("gtr", i + 3, 0.38, 0.16); },
  whoosh(k = 0.5) { flapHit(0.24 + 0.16 * Math.min(1.6, k)); },
  creak(f = 0.5) { hit("creak*", 0.26 + 0.34 * f, { n: 6 }); },
  star(i = 0) { hit(["mitten", "kite", "boat"][i] || "kite", 0.8); [2, 4, 6].forEach((d, q) => pluck("cel", d + i, 0.6, 0.05 + q * 0.13)); },
  tap(i = 0) { hit("tap" + (i ? 1 : 0), 0.32, { pure: true }); },
  power() { [1, 2, 3, 4, 5, 6].forEach((d, q) => pluck("harp", d, 0.22 + 0.03 * q, 0.05 + q * 0.07)); },
  light() { sfx.power(); }, unlock() { [0, 2, 3, 5].forEach((d, q) => pluck("harp", d, 0.4, q * 0.12)); }, clear() { pluck("gtr", 3, 0.4); }, flip() { flapHit(0.45); pluck("gtr", 4, 0.3, 0.05); },
  win() { [0, 1, 2, 3, 4, 5, 6].forEach((d, q) => pluck("harp", d, 0.45, q * 0.1)); }, gate() { sfx.win(); }, wake(n = 0) { hit("flame*", 0.28, { n: 4 }); },
  lamp() { hit("lamp", 0.85, { pure: true }); [0, 1, 2, 3, 4, 5, 6, 7].forEach((d, q) => pluck("harp", d, 0.36 + 0.02 * q, 0.3 + q * 0.085)); },
  touch(f = 0.5) { if (f > 0.35) hit("land*", 0.3 + 0.4 * f, { n: 2 }); else hit("step*", 0.5, { n: 6 }); }, land() { sfx.touch(0.4); }, bump() { sfx.touch(0.6); }, crash() { hit("land*", 0.8, { n: 2, rate: 0.85 }); },
  jump() { flapHit(0.42); hit("step*", 0.4, { n: 6 }); }, close() { flapHit(0.4); }, reel(k = 0) { hit("creak*", 0.07, { n: 6, rate: 1.25 + 0.3 * k }); },
  fall() { hit("flap*", 0.6, { n: 6, rate: 0.75 }); pluck("gtr", 0, 0.3, 0.1); }, fail() { sfx.fall(); }, tick() { hit("ui", 0.4); }, coin() { pluck("cel", 4, 0.25); },
};
function buzz(ms) { try { if (save.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
