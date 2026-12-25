// Rooftop Lantern: sound effects and the generated background music.
"use strict";

// ---------- Audio ----------
let AC = null, master = null, sfxBus = null, musicBus = null, musicDuck = null, echoBus = null, muted = false;   // (an old mute flag from the cave game is ignored: the volume sliders control sound)
// The key and scale the sound effects play in.
const mood = { root: 220.0, scale: [0, 3, 5, 7, 10] };
const pitch = (deg, oct = 0) => {
  const n = mood.scale.length, d = ((deg % n) + n) % n;
  return mood.root * Math.pow(2, (mood.scale[d] + 12 * (oct + Math.floor(deg / n))) / 12);
};
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain();
      master.connect(AC.destination);
      sfxBus = AC.createGain();
      musicBus = AC.createGain();
      sfxBus.connect(master);
      musicDuck = AC.createGain(); musicBus.connect(musicDuck); musicDuck.connect(master);
      // A feedback delay gives every sound an echo.
      echoBus = AC.createGain();
      const delay = AC.createDelay(1);
      delay.delayTime.value = 0.27;
      const fb = AC.createGain();
      fb.gain.value = 0.4;
      const lp = AC.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2000;
      echoBus.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(master);
      fb.gain.value = 0.28;
      // A reverb: a long, darkening tail made from decaying noise.
      const verb = AC.createConvolver(), len = Math.floor(AC.sampleRate * 2.8);
      const ir = AC.createBuffer(2, len, AC.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        let lpState = 0;
        for (let k = 0; k < len; k++) {
          const p = k / len;
          lpState += (Math.random() * 2 - 1 - lpState) * (0.55 - p * 0.45);  // darker as it fades
          d[k] = lpState * Math.pow(1 - p, 2.6);
        }
      }
      verb.buffer = ir;
      const verbGain = AC.createGain();
      verbGain.gain.value = 0.55;
      echoBus.connect(verb); verb.connect(verbGain); verbGain.connect(master);
      applyVolumes();
      setInterval(musicTick, 60);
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
  master.gain.value = muted ? 0 : 1;
  sfxBus.gain.value = save.settings.sfx * 0.75;
  musicBus.gain.value = save.settings.music * 0.6;
}
function note(freq, o = {}) {
  if (!AC) return;
  const t = Math.max(AC.currentTime, o.time || AC.currentTime + (o.at || 0));
  const dur = o.dur || 0.5, vol = o.vol || 0.15;
  const osc = AC.createOscillator(), g = AC.createGain();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + dur);
  // Bell tone: a second oscillator bends the first one's pitch, brightly at first, then fades.
  if (o.fm) {
    const mod = AC.createOscillator(), mg = AC.createGain();
    mod.frequency.value = freq * o.fm;
    mg.gain.setValueAtTime(freq * (o.fmDepth || 1.2), t);
    mg.gain.exponentialRampToValueAtTime(1, t + dur * 0.7);
    mod.connect(mg); mg.connect(osc.frequency);
    mod.start(t); mod.stop(t + dur + 0.05);
  }
  // Chorus: a slightly detuned twin makes pads warm and wide.
  if (o.chorus) {
    const twin = AC.createOscillator();
    twin.type = osc.type;
    twin.frequency.value = freq;
    twin.detune.value = o.chorus;
    osc.detune.value = -o.chorus;
    twin.connect(g);
    twin.start(t); twin.stop(t + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = g;
  if (o.lowpass) {
    const f = AC.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = o.lowpass;
    g.connect(f); out = f;
  }
  osc.connect(g);
  const bus = o.music ? musicBus : sfxBus;
  // Sounds from things to your left or right come from that side (best with headphones).
  if (o.pan && AC.createStereoPanner) {
    const p = AC.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, o.pan));
    out.connect(p);
    out = p;
  }
  out.connect(bus);
  if (o.echo !== 0) {
    const s = AC.createGain();
    s.gain.value = (o.echo == null ? 0.6 : o.echo) * (o.music ? save.settings.music * 0.6 : save.settings.sfx * 0.75);
    out.connect(s); s.connect(echoBus);
  }
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Background music: an electronic groove (below) whose key, chords and tempo come from the
// district you're in.
const music = { kicks: [], root: 0, on: false, layers: 0, step: 0, next: 0, intensity: 0, district: null, grow: 0, lv: 0 };
function musicStart(seed, layers) {
  music.layers = layers; music.intensity = 0; music.grow = 0; music.lv = 0;
  if (!music.on && AC) { music.step = 0; music.next = AC.currentTime + 0.15; }
  music.on = true;
}
function musicStop() { music.on = false; }
// A fall: the music drops away at once, down to its heartbeat, and comes back with the next try.
function musicFall() {
  music.grow = 0; music.lv = 0; if (!AC || !musicDuck) return;
  const g = musicDuck.gain, t = AC.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.05, g.value), t); g.linearRampToValueAtTime(0.12, t + 0.09); g.setValueAtTime(0.12, t + 0.55); g.linearRampToValueAtTime(1, t + 1.6);
}
// How many layers play: 0 the bed, 1 brushed hats, 2 plucked notes, 3 the full beat, 4 claps and chords, 5 a lead.
const musicLevel = () => Math.max(Math.min(5, Math.floor((music.grow || 0) * 5 + 0.001)), music.layers >= 3 ? 3 : 0);
function musicTick() {
  if (!AC || !music.on || muted || AC.state !== "running") { if (AC) music.next = AC.currentTime + 0.1; return; }
  beatTick();
}

// The swing's music (in A minor unless the district says otherwise): a calm bed of heartbeat, pad and bass
// under your grab melody. Every clean release lets a little more of the band in, one layer at a time; a bad one
// takes some away, and a fall takes it all.
// It gets a little faster and fuller the faster you run.
const BEAT_SCALE = [0, 2, 3, 5, 7, 8, 10], BEAT_PROG = [0, 5, 2, 6];
const beatHz = (deg, oct) => ((music.district && music.district.base) || 110) * Math.pow(2, (BEAT_SCALE[((deg % 7) + 7) % 7] + 12 * (oct + Math.floor(deg / 7))) / 12);
// How hard the beat is hitting right now: 1 on a kick, fading over about a tenth of a second.
function beatPulse() { if (!AC || !music.on || !music.kicks.length) return 0; const now = AC.currentTime; let last = -1; for (const k of music.kicks) if (k <= now) last = k; return last < 0 ? 0 : Math.exp(-(now - last) * 9); }
function beatTick() {
  const D = music.district || {}, bpm = (D.bpm || 116) + (music.intensity || 0) * 14, step = 60 / bpm / 4, PROG = D.prog || BEAT_PROG;
  while (music.next < AC.currentTime + 0.3) {
    const k = music.step, t = music.next, bar = Math.floor(k / 16), root = PROG[bar % 4], s = k % 16, want = musicLevel();
    // A new layer waits for the start of a half bar, so it enters like a musician would; a lost one leaves on the next beat.
    if (want > music.lv ? s % 8 === 0 : want < music.lv && s % 4 === 0) music.lv = want > music.lv ? music.lv + 1 : want;
    const lv = music.lv, full = lv >= 3;
    // Calm bed (most of the time): a soft heartbeat, a warm pad and a slow bass, so your grab melody leads.
    // Everything over it is earned (see musicLevel).
    if (lv >= 1 && !full && s % 4 === 2) noise({ time: t, filter: "highpass", freq: 7000, q: 0.5, dur: 0.07, attack: 0.012, vol: 0.036, music: true });
    if (lv >= 2 && !full && s % 4 === 0) note(beatHz(root + [0, 4, 2, 7][(s / 4) % 4], 1), { time: t, dur: step * 3.4, vol: 0.05, type: "triangle", lowpass: 2200, attack: 0.005, echo: 0.4, music: true });
    if (full ? s % 4 === 0 : s === 0 || s === 8) { note(full ? 150 : 110, full ? { time: t, dur: 0.28, vol: 0.32, glide: 42, echo: 0, attack: 0.003, music: true } : { time: t, dur: 0.24, vol: 0.17, glide: 48, lowpass: 320, echo: 0, attack: 0.004, music: true }); music.kicks.push(t); if (music.kicks.length > 8) music.kicks.shift(); }
    if (!full && (s === 2 || s === 10)) note(100, { time: t, dur: 0.18, vol: 0.08, glide: 46, lowpass: 280, echo: 0, attack: 0.004, music: true });
    if (!full && s === 0) [0, 2, 4].forEach((d, i) => note(beatHz(root + d, 0), { time: t + i * 0.02, dur: step * 16, vol: 0.016, chorus: 7, lowpass: 1400, attack: 0.7, echo: 0.5, music: true }));
    music.root = root;
    // Each district's own sounds under the music.
    const A = D.amb, rnd = Math.random();
    if (A === 0 && s === 0 && bar % 2 === 0) noise({ time: t, filter: "lowpass", freq: 160, q: 0.5, dur: step * 30, attack: 1.2, vol: 0.02, music: true });
    else if (A === 1 && s === 10 && rnd < 0.5) note(beatHz(root + [4, 7, 9, 11][Math.floor(rnd * 8) % 4], 3), { time: t, dur: 1.2, vol: 0.012, type: "triangle", echo: 1, music: true });
    else if (A === 2 && s === 0 && bar % 2 === 0) noise({ time: t, filter: "lowpass", freq: 300, glide: 900, q: 0.7, dur: step * 28, attack: 1.4, vol: 0.035, music: true });
    else if (A === 3 && s % 2 === 1 && rnd < 0.12) note(beatHz(root + [0, 2, 4, 7][Math.floor(rnd * 32) % 4], 3), { time: t, dur: 0.06, vol: 0.01, type: "square", lowpass: 3500, music: true });
    else if (A === 4 && s % 4 === 2) for (let q = 0; q < 2; q++) noise({ time: t + q * 0.05, filter: "bandpass", freq: 4800, q: 8, dur: 0.035, attack: 0.002, vol: 0.012, music: true });
    else if (A === 5 && s === 0 && bar % 2 === 0) noise({ time: t, filter: "bandpass", freq: 500, glide: 1100, q: 1.2, dur: step * 30, attack: 1.6, vol: 0.022, music: true });
    if (lv >= 4 && (s === 4 || s === 12)) noise({ time: t, filter: "bandpass", freq: 1700, q: 0.7, dur: 0.16, attack: 0.002, vol: 0.16, music: true });
    if (full && s % 2 === 0) noise({ time: t, filter: "highpass", freq: 8500, q: 0.5, dur: s % 4 === 2 ? 0.12 : 0.04, attack: 0.001, vol: s % 4 === 2 ? 0.05 : 0.03, music: true });
    if (!full && (s === 0 || s === 8)) note(beatHz(root, -1), { time: t, dur: step * 7.5, vol: 0.07, type: "triangle", lowpass: 520, attack: 0.02, echo: 0, music: true });
    if (full && s % 2 === 0) note(beatHz(root, -1) * (s % 8 === 6 ? 2 : 1), { time: t, dur: step * 1.7, vol: 0.09, type: "sawtooth", lowpass: 380 + (music.intensity || 0) * 500, attack: 0.004, echo: 0, music: true });
    if (lv >= 4 && (s === 0 || s === 6 || s === 10)) [0, 2, 4].forEach(d => note(beatHz(root + d, 1), { time: t, dur: step * 2.2, vol: 0.032, type: "sawtooth", chorus: 8, lowpass: 1800, attack: 0.005, echo: 0.25, music: true }));
    // A lead melody joins last: a little phrase in the district's key.
    if (lv >= 5 && (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14)) { const mel = [4, 2, 4, 7, 6, 4][[0, 3, 6, 8, 11, 14].indexOf(s)] + (bar % 2 ? 2 : 0); note(beatHz(root + mel, 2), { time: t, dur: step * 2.6, vol: 0.045, type: "triangle", lowpass: 3200, attack: 0.01, echo: 0.5, music: true }); }
    if (full && s % 2 === 0) { const arp = [0, 2, 4, 7, 4, 2, 7, 9][(s / 2) % 8]; note(beatHz(root + arp, 2), { time: t, dur: step * 1.6, vol: 0.02, type: "square", lowpass: 2600, attack: 0.003, echo: 0.4, music: true }); }
    music.step++; music.next += step;
  }
}

const sfx = {
  coin(n = 0) { const p = [0, 2, 4, 7, 9][n % 5] + 12 * Math.min(2, Math.floor(n / 5) % 3); note(988 * Math.pow(2, p / 12), { dur: 0.13, vol: 0.07, type: "square", lowpass: 4200, attack: 0.002, echo: 0.15 }); note(1976 * Math.pow(2, p / 12), { at: 0.04, dur: 0.1, vol: 0.03, type: "triangle", echo: 0 }); },
  jump() { noise({ filter: "highpass", freq: 900, glide: 3200, dur: 0.22, attack: 0.01, vol: 0.07 }); note(330, { dur: 0.16, vol: 0.06, type: "triangle", glide: 660, attack: 0.003, echo: 0 }); },
  land() { note(110, { dur: 0.1, vol: 0.12, glide: 60, echo: 0, attack: 0.002 }); },
  crash() { noise({ filter: "lowpass", freq: 1800, glide: 120, dur: 0.6, attack: 0.002, vol: 0.2 }); note(90, { dur: 0.45, vol: 0.2, glide: 35, echo: 0.2, attack: 0.002 }); note(220, { at: 0.02, dur: 0.25, vol: 0.08, type: "triangle", lowpass: 900, glide: 80, echo: 0 }); },
  power() { [0, 4, 7, 12, 16].forEach((d, i) => note(523 * Math.pow(2, d / 12), { at: i * 0.05, dur: 0.4, vol: 0.075, type: "triangle", echo: 0.4 })); },
  close() { noise({ filter: "bandpass", freq: 600, glide: 2400, q: 1.2, dur: 0.3, attack: 0.02, vol: 0.12 }); },
  // A star landing on the end card: each one a step higher; the third rings longer.
  star(i = 0) { const d = [0, 4, 7][i] || 0; note(659.25 * Math.pow(2, d / 12), { dur: i === 2 ? 0.9 : 0.35, vol: 0.07, type: "triangle", echo: 0.6 }); note(1318.5 * Math.pow(2, d / 12), { at: 0.02, dur: 0.25, vol: 0.03, fm: 3, fmDepth: 0.5, echo: 0.6 }); if (i === 2) [12, 16, 19].forEach((x, k) => note(659.25 * Math.pow(2, x / 12), { at: 0.18 + k * 0.07, dur: 0.8, vol: 0.04, type: "triangle", echo: 0.8 })); },
  clear() { note(784, { dur: 0.12, vol: 0.05, type: "triangle", echo: 0.2 }); note(1175, { at: 0.06, dur: 0.16, vol: 0.05, type: "triangle", echo: 0.2 }); },
  // Letting go: a soft whoosh, fuller the faster you fly (0..1). (It used to take the speed as a pan, so every whoosh sat hard right.)
  whoosh: (k = 0.5) => noise({ freq: 400, glide: 1200, q: 1.2, dur: 0.42, attack: 0.012, vol: 0.06 + 0.07 * Math.max(0, Math.min(1, k)), echo: 0.5 }),
  // A Perfect rings the current chord of the music, a step higher with each one in a chain.
  perfect(n = 1) { if (music.on) { const up = Math.min(6, n - 1); [0, 2, 4].forEach((d, i) => note(beatHz(music.root + d + up, 2), { at: i * 0.045, dur: 0.26, vol: 0.08, type: "triangle", echo: 0.4 })); return; } const p = Math.min(14, (n - 1) * 2); [0, 4, 7].forEach((d, i) => note(784 * Math.pow(2, (d + p) / 12), { at: i * 0.045, dur: 0.22, vol: 0.08, type: "triangle", echo: 0.35 })); },
  flip() { [0, 7, 12].forEach((d, i) => note(659 * Math.pow(2, d / 12), { at: i * 0.06, dur: 0.22, vol: 0.075, type: "triangle", echo: 0.35 })); },
  tap(i = 0) { note(i ? 1760 : 1480, { dur: 0.16, vol: 0.09, type: "triangle", attack: 0.001, echo: 0.3 }); note(i ? 3520 : 2960, { dur: 0.05, vol: 0.03, attack: 0.001, echo: 0 }); },   // a knuckle on lantern glass
  bump() { note(140, { dur: 0.16, vol: 0.12, glide: 70, echo: 0.2 }); },
  light() { [0, 2, 4, 7].forEach((d, i) => note(pitch(d, 1), { at: i * 0.07, dur: 0.6, vol: 0.09, type: "triangle", echo: 0.5 })); },
  fail() { [4, 3, 2, 0].forEach((d, i) => note(pitch(d, 0), { at: i * 0.18, dur: 0.7, vol: 0.09, type: "triangle" })); },
  // A fall with another try coming right up: one soft note sinking, not a whole goodbye.
  fall() { note(pitch(2, 0), { dur: 0.5, vol: 0.08, type: "triangle", glide: pitch(0, -1), lowpass: 1400, echo: 0.5 }); },
  win() {
    [0, 2, 4, 7].forEach((d, i) => note(pitch(d, 1), { at: i * 0.11, dur: 1.4, vol: 0.09 }));
    note(pitch(0, -1), { dur: 1.8, vol: 0.08, type: "triangle" });
  },
  gate() { note(pitch(0, -2), { dur: 1.6, vol: 0.14, type: "sawtooth", lowpass: 500, attack: 0.2, echo: 0.6 }); [0, 4, 7, 12].forEach((d, i) => note(pitch(d, 0), { at: 0.2 + i * 0.09, dur: 1.2, vol: 0.06 })); },
  tick() { note(1400, { dur: 0.05, vol: 0.05, type: "square", lowpass: 2500, echo: 0 }); },
  unlock() { [0, 4, 7, 9, 14].forEach((d, i) => note(pitch(d, 0), { at: i * 0.08, dur: 0.8, vol: 0.07 })); },
};
// Filtered noise: hats, claps and whooshes.
let noiseBuf = null;
function noise(o = {}) {
  if (!AC) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; }
  const t = o.time ? Math.max(AC.currentTime, o.time) : AC.currentTime + (o.at || 0), dur = o.dur || 0.5;
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = o.filter || "bandpass"; f.frequency.setValueAtTime(o.freq || 800, t); f.Q.value = o.q || 1;
  if (o.glide) f.frequency.exponentialRampToValueAtTime(o.glide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol || 0.1, t + (o.attack || 0.02));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g);
  let out = g;
  if (o.pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-0.95, Math.min(0.95, o.pan)); g.connect(p); out = p; }
  out.connect(o.music ? musicBus : sfxBus);
  if (o.echo) { const s = AC.createGain(); s.gain.value = o.echo * save.settings.sfx * 0.75; out.connect(s); s.connect(echoBus); }
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
// ---------- Your swing is the melody ----------
// Every grab plays the next note of the district's phrase, in the chord the music is on, so a
// clean run of grabs sings a tune. A tiny click answers at once (feel must never wait); the bell
// itself lands on the music's next sixteenth when that is close enough to feel like your timing.
const GRAB_PHRASES = [
  [0, 2, 4, 2, 5, 4, 2, 7],    // Downtown: steady, hopeful
  [4, 5, 4, 2, 0, 2, 4, 9],    // the Markets: a lilting folk turn
  [0, 4, 7, 4, 2, 4, 0, 6],    // the Harbour: wide, like a horn across water
  [7, 7, 4, 9, 7, 4, 2, 4],    // the Arcade: bouncy, on repeat
  [2, 4, 0, 4, 7, 6, 4, 2],    // the Park: a music-box lullaby
  [0, 4, 7, 9, 11, 9, 7, 14]   // the Tower: climbing toward dawn
];
function onBeatGrid(maxWait = 0.06) {
  if (!AC || !music.on || !music.kicks.length) return 0;
  const D = music.district || {}, step = 60 / ((D.bpm || 116) + (music.intensity || 0) * 14) / 4, now = AC.currentTime;
  let last = -1; for (const k of music.kicks) if (k <= now) last = k;
  if (last < 0) return 0;
  const wait = last + Math.ceil((now - last) / step - 1e-4) * step - now;
  return wait >= 0 && wait <= maxWait ? wait : 0;
}
// The tune grows with the district: with no homes relit it is four notes; each home you relight there
// lets more of the phrase sing (all eight at ten homes), and a finished district sings a harmony with you.
const grabPhraseLen = () => { const D = music.district; if (!D || typeof districtHomes !== "function") return 8; try { return Math.min(8, 4 + Math.ceil(districtHomes(D.amb | 0) * 0.4)); } catch (e) { return 8; } };
sfx.grab = (i = 0) => {
  const D = music.district || {}, ph = GRAB_PHRASES[(D.amb | 0) % GRAB_PHRASES.length], n = grabPhraseLen(), deg = ph[((i % n) + n) % n];
  const f = music.on ? beatHz(music.root + deg, 2) : pitch(deg, 1), at = onBeatGrid();
  note(f * 2, { dur: 0.05, vol: 0.025, type: "triangle", attack: 0.002, echo: 0 });
  note(f, { at, dur: 0.6, vol: 0.075, fm: 2, fmDepth: 0.9, attack: 0.004, echo: 0.55 });
  if (music.district && typeof districtHomes === "function" && districtHomes(music.district.amb | 0) >= 10) note(music.on ? beatHz(music.root + deg + 2, 2) : pitch(deg + 2, 1), { at: at + 0.01, dur: 0.6, vol: 0.04, fm: 2, fmDepth: 0.7, attack: 0.006, echo: 0.55 });
};
// The city answers: each building that wakes rings one warm, low note of the current chord, so
// the more of the city you light, the fuller the harmony under your melody.
sfx.wake = (n = 0) => {
  const deg = [0, 2, 4, 6][((n % 4) + 4) % 4];
  const f = music.on ? beatHz(music.root + deg, 1) : pitch(deg, 0);
  note(f, { at: onBeatGrid(0.1), dur: 1.3, vol: 0.04, type: "triangle", attack: 0.03, lowpass: 2400, echo: 0.7 });
};
// Reeling in: a soft tick that climbs as the rope gets shorter.
sfx.reel = (k = 0) => note(520 + k * 520, { dur: 0.045, vol: 0.022, type: "triangle", attack: 0.004 });
// A window lights up: a warm rising chord, plucked, never like church bells.
// The street lamp on their roof: a hand on the iron post, the flame taking, then the light going out over the city.
// A high catch (two turns) climbs one step further.
sfx.lamp = (turns = 1) => { note(392, { dur: 0.5, vol: 0.05, attack: 0.002, echo: 0.3 }); note(1046.5, { dur: 0.35, vol: 0.022, attack: 0.002, echo: 0.3 }); noise({ freq: 500, glide: 2600, q: 0.8, dur: 0.4, attack: 0.03, vol: 0.09, echo: 0.4 });
  [0, 4, 7, 12, 16, ...(turns > 1 ? [19, 24] : [])].forEach((d, i) => note(261.63 * Math.pow(2, d / 12), { at: 0.16 + i * 0.085, dur: 1.5, vol: 0.05, type: "triangle", attack: 0.01, echo: 0.9 })); note(130.8, { at: 0.16, dur: 1.8, vol: 0.07, type: "triangle", attack: 0.02, echo: 0.4 }); };
// Feet on a roof, louder and lower the harder you come down (0..1).
sfx.touch = (f = 0.5) => { note(190 - 80 * f, { dur: 0.1 + 0.1 * f, vol: 0.04 + 0.1 * f, glide: 60, attack: 0.003, echo: 0.1 }); noise({ filter: "lowpass", freq: 900 + 900 * f, glide: 200, q: 0.7, dur: 0.09 + 0.1 * f, attack: 0.004, vol: 0.03 + 0.09 * f }); };
// The line takes your weight at the bottom of a swing: a short, low creak.
sfx.creak = (f = 0.5) => noise({ filter: "bandpass", freq: 210 + 60 * f, glide: 130, q: 9, dur: 0.22, attack: 0.03, vol: 0.05 + 0.12 * f });
// The air: one steady stream of noise that opens up as you go faster, and falls silent when you stop.
let air = null;
function airSound(R) {
  if (!AC) return;
  const on = R && R.mode3 && !R.paused && !R.over && !R.cleared && !R.attract, k = on ? Math.max(0, Math.min(1, (Math.hypot(R.vx, R.vy) - 12) / 24)) : 0;
  if (!air) {
    if (!k) return;
    if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = "bandpass"; f.Q.value = 0.8; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(sfxBus); src.start(); air = { f, g };
  }
  air.g.gain.setTargetAtTime(k * k * 0.16, AC.currentTime, on ? 0.09 : 0.05); air.f.frequency.setTargetAtTime(320 + 1300 * k, AC.currentTime, 0.12);
}
function buzz(ms) { try { if (save.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
