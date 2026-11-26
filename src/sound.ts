// Sound effects, ambience and music, synthesized with the Web Audio API so the game ships
// no audio files. Browsers only allow audio after the player interacts, so call ensure()
// from a tap.
//
// Routing: effects, music and ambience each have their own level, all pass through a
// shared reverb "room" and a compressor that keeps loud moments from distorting.
import type { Settings } from "./logic/save";

import { degreeToSemi, melody, sectionAt, songFor, type Song } from "./music";

/** Each island's tune for perfect drops in a row: semitones above middle C, 16 notes in
 *  four little phrases (original melodies written for Skyrise). */
const SONGS: Record<string, number[]> = {
  meadow: [0, 4, 7, 9, 7, 4, 2, 4, 5, 9, 12, 9, 7, 4, 2, 0],
  snow: [9, 7, 4, 7, 9, 12, 11, 9, 7, 4, 2, 4, 7, 5, 4, 2],
  desert: [2, 3, 7, 3, 2, 0, -2, 0, 2, 7, 8, 7, 3, 2, 0, 2],
  blossom: [7, 9, 12, 14, 12, 9, 7, 4, 7, 9, 7, 4, 2, 4, 7, 12],
  volcano: [0, 3, 5, 7, 10, 7, 5, 3, 0, -2, 0, 3, 7, 5, 3, 0],
  candy: [12, 11, 9, 7, 9, 11, 12, 16, 14, 12, 11, 12, 9, 7, 5, 4],
};


export class Sound {
  /** 0 to 3: how much of the music plays (pad and a soft tune, then bass, then the full
   *  melody and drums, then bells on top). */
  intensity = 0;
  /** The island's song (see music.ts). */
  private song: Song = songFor("meadow");
  private ac: AudioContext | null = null;
  private sfx: GainNode | null = null;
  private mus: GainNode | null = null;
  private amb: GainNode | null = null;
  private reverb: GainNode | null = null;
  private echo: DelayNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private windBed: { filter: BiquadFilterNode; gain: GainNode } | null = null;
  private city: GainNode | null = null;
  private ducked = false;
  private next = 0;
  private step = 0;
  private night = 0;
  private altitude = 0;
  private chirpAt = 0;
  private cricketAt = 0;

  /** Reads the settings fresh each time, so loading a save code takes effect at once. */
  constructor(private readonly getSettings: () => Settings) {
    // Pause audio while the page is in the background.
    document.addEventListener("visibilitychange", () => {
      if (!this.ac) return;
      // Coming back: resume (iOS may report "interrupted" after a call; the next tap
      // retries through ensure() if the browser wants a gesture first).
      if (document.hidden) void this.ac.suspend(); else void this.ac.resume().catch(() => {});
    });
    // Music from the very start: the app's web view lets sound play without a tap, so start
    // at once. In a browser that still wants a gesture first, the very first touch anywhere
    // (not only certain buttons) starts it.
    const wake = () => {
      this.ensure();
      if (this.ac?.state === "running") for (const ev of ["pointerdown", "touchend", "keydown", "click"]) document.removeEventListener(ev, wake, true);
    };
    for (const ev of ["pointerdown", "touchend", "keydown", "click"]) document.addEventListener(ev, wake, true);
    setTimeout(() => this.ensure(), 0);
  }

  private get settings(): Settings { return this.getSettings(); }

  ensure(): void {
    if (!this.ac) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      try { this.ac = new Ctx(); } catch { return; }
      this.build(this.ac);
      setInterval(() => this.tick(), 60);
    }
    if (this.ac.state !== "running" && this.ac.state !== "closed") void this.ac.resume().catch(() => {});
  }

  private build(ac: AudioContext): void {
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    comp.connect(ac.destination);

    // A soft room: a generated impulse response, two seconds of decaying stereo noise.
    const len = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const conv = ac.createConvolver();
    conv.buffer = ir;
    const wet = ac.createGain();
    wet.gain.value = 0.32;
    conv.connect(wet).connect(comp);
    this.reverb = ac.createGain();
    this.reverb.connect(conv);

    // A gentle echo for the melody.
    const echo = ac.createDelay(1);
    echo.delayTime.value = (60 / this.song.bpm) * 0.75;
    const fb = ac.createGain();
    fb.gain.value = 0.32;
    const tone = ac.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2400;
    echo.connect(tone).connect(fb).connect(echo);
    tone.connect(comp);
    this.echo = echo;

    this.sfx = ac.createGain();
    this.sfx.connect(comp);
    this.sfx.connect(this.reverb);
    this.mus = ac.createGain();
    this.mus.gain.value = 0;
    this.mus.connect(comp);
    this.mus.connect(this.reverb);
    this.amb = ac.createGain();
    this.amb.connect(comp);

    this.noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Ambient beds that loop forever; their levels follow the tower.
    const loop = () => { const s = ac.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.start(); return s; };
    const wf = ac.createBiquadFilter();
    wf.type = "bandpass";
    wf.frequency.value = 500;
    wf.Q.value = 0.6;
    const wg = ac.createGain();
    wg.gain.value = 0;
    loop().connect(wf).connect(wg).connect(this.amb);
    this.windBed = { filter: wf, gain: wg };
    const cf = ac.createBiquadFilter();
    cf.type = "lowpass";
    cf.frequency.value = 260;
    this.city = ac.createGain();
    this.city.gain.value = 0;
    loop().connect(cf).connect(this.city).connect(this.amb);

    this.next = ac.currentTime + 0.1;
    this.applySettings();
  }

  applySettings(): void {
    const ac = this.ac;
    if (!ac || !this.sfx || !this.amb) return;
    this.sfx.gain.setTargetAtTime(this.settings.sound ? 1 : 0, ac.currentTime, 0.02);
    this.amb.gain.setTargetAtTime(this.settings.sound ? 1 : 0, ac.currentTime, 0.3);
    this.applyMusic();
  }

  /** Lowers the music, for the pause menu. */
  duck(on: boolean): void {
    this.ducked = on;
    this.applyMusic();
  }

  private applyMusic(): void {
    if (!this.mus || !this.ac) return;
    const target = this.settings.music ? (this.ducked ? 0.15 : 0.5) : 0;
    this.mus.gain.setTargetAtTime(target, this.ac.currentTime, 0.4);
  }

  /**
   * Called every frame with where the camera is: `altitude` 0 on the ground to 1 high up,
   * `night` 0 to 1, `wind` 0 to 1, and whether a tower is being built.
   */
  /** A hammer on wood, twice: something is being built. */
  hammer(): void {
    for (const d of [0, 0.2]) { this.noise(0.05, 0.05, 1500, "bandpass", 4, d); this.tone(190, 0.07, "triangle", 0.045, d); this.tone(900, 0.02, "square", 0.012, d); }
  }
  /** A bright little fanfare: a build is finished. */
  tada(): void {
    [0, 4, 7].forEach((n, i) => this.tone(523 * Math.pow(2, n / 12), 0.16, "triangle", 0.06, i * 0.07));
    [0, 4, 7, 12].forEach(n => this.tone(523 * Math.pow(2, n / 12), 0.7, "triangle", 0.045, 0.24));
    [12, 16, 19].forEach((n, i) => this.bell(1046 * Math.pow(2, n / 12), 0.6, 0.035, 0.26 + i * 0.05, i - 1));
  }
  /** The town's own sounds: the hum of the streets grows with how many people live there,
   *  and now and then a car goes by, a horn sounds far off, people chatter, birds sing by
   *  day. Called every frame while the town is on screen; `busy` is 0-1. */
  private lifeAt = 0;
  townLife(busy: number, night: number, on: boolean): void {
    const ac = this.ac;
    this.townBusy = on ? busy : -1;
    if (!ac || !on) return;
    const t = ac.currentTime;
    if (t < this.lifeAt) return;
    // More often in a busy town (every ~6s when empty, ~1.5s when full).
    this.lifeAt = t + (6 - busy * 4.5) * (0.6 + Math.random() * 0.8);
    const r = Math.random(), pan = Math.random() * 1.6 - 0.8;
    if (r < 0.4) this.noise(1.4, 0.012 + busy * 0.02, 700, "bandpass", 1.5, 0, 0.5, 300 + Math.random() * 200);
    else if (r < 0.55 && busy > 0.2) { const f = 380 + Math.random() * 80; this.tone(f, 0.12, "square", 0.008, 0, 0, this.sfx, pan); this.tone(f * 1.26, 0.14, "square", 0.007, 0.13, 0, this.sfx, pan); }
    else if (r < 0.8 && busy > 0.1) this.noise(1.1, 0.008 + busy * 0.012, 1100, "bandpass", 3, 0, 0.3);
    else if (night < 0.5) { const f = 2600 + Math.random() * 900; for (let k = 0; k < 3; k++) this.tone(f + k * 140, 0.07, "sine", 0.012, k * 0.11, f * 1.15, this.sfx, pan); }
    this.townMoodSounds(t, night);
  }
  private townBusy = -1;
  /** The season and weather over the town, for its own sounds. */
  private mood = { season: "", weather: "clear" };
  private moodAt = 0;
  private wavesAt = 0;
  townMood(season: string, weather: string): void { this.mood.season = season; this.mood.weather = weather; }
  /** The town's season and weather, heard: waves on the beach, gulls in summer, more birds in
   *  spring, owls on Halloween nights, sleigh bells in winter, and rain on the streets. */
  private townMoodSounds(t: number, night: number): void {
    const m = this.mood, pan = Math.random() * 1.6 - 0.8;
    // Waves rolling in on the beach, every few seconds.
    if (t > this.wavesAt) { this.wavesAt = t + 5 + Math.random() * 4; this.noise(2.6, 0.01, 420, "lowpass", 0.8, 0, 1.2); }
    if (m.weather === "rain") for (let k = 0; k < 3; k++) this.noise(0.5, 0.006, 3200, "highpass", 0.7, k * 0.17, 0.05);
    if (t < this.moodAt) return;
    this.moodAt = t + 4 + Math.random() * 7;
    const r = Math.random();
    if (m.season === "summer" && night < 0.5 && r < 0.6) {
      // A seagull: two falling cries.
      for (let k = 0; k < 2; k++) this.tone(1900 - k * 120, 0.22, "sine", 0.012, k * 0.28, 1250, this.sfx, pan);
    } else if (m.season === "spring" && night < 0.5 && r < 0.7) {
      const f = 3000 + Math.random() * 700;
      for (let k = 0; k < 5; k++) this.tone(f + (k % 2) * 260, 0.06, "sine", 0.011, k * 0.09, f * 1.2, this.sfx, pan);
    } else if (m.season === "halloween" && night > 0.5 && r < 0.6) {
      // An owl: hoo... hoo-hoo.
      [0, 0.55, 0.8].forEach(d => this.tone(410, 0.32, "sine", 0.02, d, 370, this.sfx, pan));
    } else if (m.season === "winter" && r < 0.5) {
      // Sleigh bells going by.
      for (let k = 0; k < 8; k++) this.tone(2400 + (k % 3) * 380, 0.09, "triangle", 0.006, k * 0.07, 0, this.sfx, pan);
    }
  }

  ambience(altitude: number, night: number, wind: number, active: boolean): void {
    const ac = this.ac;
    this.altitude = altitude;
    this.night = night;
    if (!ac || !this.windBed || !this.city) return;
    const t = ac.currentTime;
    const gust = 0.5 + 0.5 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    // Quieter on the menus, fuller while building.
    this.windBed.gain.gain.setTargetAtTime((0.015 + altitude * 0.09 + wind * 0.08) * (0.6 + gust * 0.6) * (active ? 1 : 0.6), t, 0.4);
    this.windBed.filter.frequency.setTargetAtTime(380 + altitude * 500 + wind * 500 + gust * 200, t, 0.4);
    // (Over the town the hum follows how busy it is.)
    const hum = this.townBusy >= 0 ? 0.035 + this.townBusy * 0.07 : 0.08;
    this.city.gain.setTargetAtTime(Math.max(0, 1 - altitude * 3) * (1 - night * 0.6) * hum, t, 0.5);
  }

  private tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.2, delay = 0, slideTo = 0, out: AudioNode | null = this.sfx, pan = 0): void {
    const ac = this.ac;
    if (!ac || !out) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = o.connect(g);
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** A bell: a sine carrier with a decaying FM sparkle. Sounds like glass or a chime. */
  private bell(freq: number, dur: number, vol: number, delay = 0, pan = 0, out: AudioNode | null = this.sfx): void {
    const ac = this.ac;
    if (!ac || !out) return;
    const t = ac.currentTime + delay;
    const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    car.frequency.value = freq;
    mod.frequency.value = freq * 3.5;
    mg.gain.setValueAtTime(freq * 2.2, t);
    mg.gain.exponentialRampToValueAtTime(1, t + dur * 0.6);
    mod.connect(mg).connect(car.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = car.connect(g);
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(out);
    car.start(t); mod.start(t);
    car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }

  /** Filtered noise: thuds, glass, wind, whooshes and crowd cheers. */
  private noise(dur: number, vol: number, freq: number, type: BiquadFilterType = "lowpass", q = 1, delay = 0, attack = 0.005, sweepTo = 0): void {
    const ac = this.ac;
    if (!ac || !this.sfx || !this.noiseBuf) return;
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = this.noiseBuf;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  /** Notes climb a pentatonic scale, so a perfect streak plays a rising tune. */

  /** A heavy floor landing: a low thud, a body knock and a short clunk, slightly different each time. */
  private thud(weight = 1): void {
    const v = 0.94 + Math.random() * 0.12;
    this.noise(0.16, 0.38 * weight, 170 * v);
    this.tone(92 * v, 0.2, "sine", 0.32 * weight, 0, 48);
    this.tone(210 * v, 0.07, "triangle", 0.06 * weight, 0.003, 120);
    this.noise(0.05, 0.08 * weight, 2600 * v, "bandpass", 2, 0.004);
  }

  // ---------- Ambience: birds by day, crickets at night, near the ground ----------

  private ambientEvents(): void {
    const ac = this.ac;
    if (!ac || !this.amb || !this.settings.sound) return;
    const t = ac.currentTime, low = 1 - Math.min(1, this.altitude * 4);
    if (low <= 0) return;
    if (this.night < 0.5 && t > this.chirpAt) {
      this.chirpAt = t + 1.5 + Math.random() * 4;
      const base = 2400 + Math.random() * 1600, pan = Math.random() * 1.6 - 0.8;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) this.tone(base, 0.08, "sine", 0.025 * low, i * 0.11, base * 1.35, this.amb, pan);
    }
    if (this.night > 0.5 && t > this.cricketAt) {
      this.cricketAt = t + 0.8 + Math.random() * 1.5;
      const pan = Math.random() * 1.6 - 0.8;
      for (let i = 0; i < 4; i++) this.tone(4400, 0.03, "square", 0.006 * low, i * 0.045, 0, this.amb, pan);
    }
  }

  // ---------- Music ----------
  // Gentle generative music. A pad always plays; bass, a plucked melody with an echo, soft
  // drums and high sparkles join as `intensity` rises. Night swaps to softer chords.

  /** Switches to an island's song (it starts at the top of its next bar). */
  setSong(id: string): void {
    if (this.song.id === id) return;
    this.song = songFor(id);
    if (this.echo) this.echo.delayTime.value = (60 / this.song.bpm) * 0.75;
    this.step = Math.ceil(this.step / 8) * 8;
  }

  private tick(): void {
    const ac = this.ac;
    if (!ac || ac.state !== "running") { if (ac) this.next = ac.currentTime + 0.1; return; }
    this.ambientEvents();
    const eighth = 60 / this.song.bpm / 2;
    if (this.next < ac.currentTime) this.next = ac.currentTime + 0.05;
    while (this.next < ac.currentTime + 0.3) {
      if (this.settings.music) this.playStep(this.step, this.next - ac.currentTime, eighth);
      this.next += eighth;
      this.step++;
    }
  }

  private playStep(step: number, delay: number, e: number): void {
    const song = this.song, bar = Math.floor(step / 8), beat = step % 8;
    const { section, barInSection, lastBarOfSection } = sectionAt(bar);
    const chord = song[section][barInSection];
    const f = (semi: number) => 130.81 * Math.pow(2, semi / 12);
    const semi = (deg: number) => degreeToSemi(song, deg);
    const night = this.night > 0.5, lvl = this.intensity;
    // Pad: the chord, held for the bar.
    if (beat === 0) chord.forEach((d, i) => this.pad(f(semi(d) + 12), e * 8, delay, i % 2 ? 0.3 : -0.3));
    // Bass: root on the beat, a passing note into the next bar.
    if (lvl >= 1) {
      if (beat === 0 || (beat === 4 && song.drive > 0)) this.tone(f(semi(chord[0]) - 12), e * 3.5, "sine", 0.17, delay, 0, this.mus);
      if (beat === 6 && song.drive > 0) this.tone(f(semi(chord[2]) - 12), e * 1.6, "sine", 0.1, delay, 0, this.mus);
    }
    // Melody: on the home screen just a few notes (softly), in play the whole tune.
    const note = melody(song, section)[barInSection * 8 + beat];
    if (note && (lvl >= 2 || (beat % 4 === 0 && !night))) {
      this.pluck(f(semi(note.deg) + 12), e * (lvl >= 2 ? note.len * 1.1 + 0.5 : 2.5), delay);
    }
    // Drums.
    if (lvl >= 2 && song.drive > 0 && !night) {
      if (beat === 0 || (beat === 4 && song.drive > 1) || (beat === 5 && song.drive === 1 && bar % 2)) this.kick(delay);
      if (beat === 4 || (song.drive > 1 && beat === 6 && bar % 2)) this.snare(delay, 1);
      if (beat % 2 === 1 || (song.drive > 1 && lvl >= 3)) this.hat(delay);
      // A little fill into each new section.
      if (lastBarOfSection && beat >= 5) this.snare(delay, 0.5 + (beat - 5) * 0.25);
    } else if (lvl >= 2 && beat % 4 === 2) this.hat(delay); // the quiet songs just tick
    // Bells sparkle over the top at full intensity.
    if (lvl >= 3 && song.sparkle && beat % 2 === 1 && Math.random() < 0.5) {
      const d = chord[Math.floor(Math.random() * chord.length)];
      this.bell(f(semi(d) + 36), e * 3, 0.022, delay, Math.random() * 1.4 - 0.7, this.mus);
    }
  }

  /** A soft snare: a short burst of filtered noise. */
  private snare(delay: number, level: number): void {
    const ac = this.ac;
    if (!ac || !this.mus || !this.noiseBuf) return;
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = this.noiseBuf;
    f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035 * level, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(f).connect(g).connect(this.mus);
    src.start(t, Math.random());
    src.stop(t + 0.18);
  }

  private pad(freq: number, dur: number, delay: number, pan: number): void {
    const ac = this.ac;
    if (!ac || !this.mus) return;
    const t = ac.currentTime + delay;
    const lp = ac.createBiquadFilter(), g = ac.createGain();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(this.night > 0.5 ? 700 : 1300, t + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(500, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 1.4);
    g.gain.setValueAtTime(0.03, t + dur - 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
    let out: AudioNode = lp.connect(g);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; out = out.connect(p); }
    out.connect(this.mus);
    for (const [fr, type] of [[freq, "sawtooth"], [freq * 1.005, "sawtooth"], [freq / 2, "triangle"]] as const) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = fr;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.9);
    }
  }

  /** A plucked note sent through the echo. */
  private pluck(freq: number, dur: number, delay: number): void {
    const ac = this.ac;
    if (!ac || !this.mus || !this.echo) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = "triangle";
    o.frequency.value = freq;
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(600, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g);
    g.connect(this.mus);
    g.connect(this.echo);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private kick(delay: number): void {
    this.tone(120, 0.22, "sine", 0.14, delay, 42, this.mus);
  }

  private hat(delay: number): void {
    const ac = this.ac;
    if (!ac || !this.mus || !this.noiseBuf) return;
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = this.noiseBuf;
    f.type = "highpass";
    f.frequency.value = 7500;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.018, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(f).connect(g).connect(this.mus);
    src.start(t, Math.random());
    src.stop(t + 0.08);
  }

  // ---------- Effects ----------
  /** A soft tick for hurrying a sale (tapped many times a second, so it stays quiet). */
  tap(): void { this.tone(1500 + Math.random() * 200, 0.03, "sine", 0.045); }
  click(): void { this.tone(1100, 0.04, "triangle", 0.06); this.tone(1650, 0.03, "sine", 0.03, 0.005); }
  /** A cup set down on the counter, and a small bell: the first coffee sold. Quiet. */
  counter(): void { this.tone(420, 0.06, "triangle", 0.05); this.tone(300, 0.05, "sine", 0.04, 0.01); this.bell(1568, 0.5, 0.035, 0.06); }
  /** A soft swish for sheets sliding up. */
  // (Levels checked by rendering every sound offline: celebrations sit near -29 dB RMS,
  // landings near -35, interface clicks well below. The whoosh was nearly silent at -61.)
  whoosh(): void { this.noise(0.22, 0.12, 500, "bandpass", 1.2, 0, 0.04, 2400); }
  land(): void { this.thud(0.8); }
  /** A soft, low "not yet" for a tap before the floor can land. */
  early(): void { this.tone(330, 0.07, "triangle", 0.04); this.tone(247, 0.08, "sine", 0.03, 0.04); }
  cut(): void {
    this.thud(0.8);
    this.noise(0.35, 0.1, 3800, "highpass", 0.7, 0.01);
    for (let i = 0; i < 4; i++) this.bell(2400 + Math.random() * 1800, 0.12, 0.012, 0.02 + i * 0.03, Math.random() * 1.2 - 0.6);
  }
  /** Which island's tune the perfect drops play (see SONGS). */
  tune = "meadow";
  perfect(combo: number): void {
    this.thud(0.55);
    // Your tower plays a song: each perfect drop in a row is the next note of the island's
    // tune, with a soft low note under the start of each phrase.
    const tune = SONGS[this.tune] ?? SONGS.meadow, step = (combo - 1) % tune.length;
    const f = 261.63 * Math.pow(2, tune[step] / 12) * (combo > tune.length ? 2 : 1);
    if (step % 4 === 0) this.bell(f / 4, 0.9, 0.05, 0, 0);
    this.bell(f, 0.9, 0.12);
    this.bell(f * 2, 0.5, 0.03, 0.02, 0.4);
    if (combo >= 5) this.bell(f * 1.5, 0.7, 0.04, 0.05, -0.4);
    // A glassy shimmer that rises with the streak, like the light running down the tower.
    const steps = Math.min(combo, 6);
    for (let i = 0; i < steps; i++) this.bell(f * 2 * Math.pow(2, (i * 2) / 12), 0.28, 0.012 + i * 0.002, 0.05 + i * 0.035, (i / 5) * 1.2 - 0.6);
  }
  /** A soft clock tick while a shrinking floor slides (higher as it gets narrower). */
  clockTick(urgency: number): void { this.tone(1400 + urgency * 900, 0.03, "square", 0.025); }
  /** A narrow tower winning width back: a bright two-note lift. */
  widen(): void { this.bell(784, 0.35, 0.06, 0, -0.3); this.bell(1175, 0.45, 0.06, 0.07, 0.3); }
  ice(): void { this.bell(1760, 0.5, 0.05, 0, -0.3); this.bell(2637, 0.4, 0.035, 0.06, 0.3); this.noise(0.25, 0.03, 6000, "highpass", 0.5); }
  garden(): void { [0, 5, 9].forEach((n, i) => this.bell(523 * Math.pow(2, n / 12), 0.4, 0.05, i * 0.06, i - 1)); }
  /** Fever lit: a rising sweep into a bright chord with a whoosh. */
  fever(): void {
    this.thud(0.8);
    this.noise(0.9, 0.05, 2400, "bandpass", 0.5, 0.0, 0.35);
    [0, 4, 7, 11, 12, 16, 19, 24].forEach((n, i) => this.bell(392 * Math.pow(2, n / 12), 0.7, 0.06, i * 0.04, (i / 7) * 1.2 - 0.6));
    [0, 7, 12].forEach(n => this.tone(196 * Math.pow(2, n / 12), 0.9, "triangle", 0.05, 0.3, 0));
  }
  /** A firework bursting far away: a soft thump and a crackle. */
  firework(): void {
    this.noise(0.5, 0.06, 900, "lowpass", 1, 0, 0.005);
    for (let i = 0; i < 6; i++) this.noise(0.05, 0.02, 5000 + Math.random() * 3000, "highpass", 1, 0.12 + i * 0.05 + Math.random() * 0.04);
  }
  /** Cheers from the island below. */
  cheer(): void { this.noise(1.6, 0.06, 1500, "bandpass", 0.6, 0, 0.35); this.noise(1.2, 0.03, 2600, "bandpass", 0.8, 0.15, 0.3); }
  streak(): void { [0, 4, 7, 12, 16, 19].forEach((n, i) => this.bell(523 * Math.pow(2, n / 12), 0.5, 0.06, i * 0.045, (i / 5) * 1.2 - 0.6)); }
  golden(): void {
    this.thud(0.7);
    [0, 4, 7, 12, 16].forEach((n, i) => this.bell(784 * Math.pow(2, n / 12), 0.6, 0.07, i * 0.05, (i / 4) * 1.2 - 0.6));
    this.noise(0.8, 0.025, 7000, "highpass", 0.5, 0.05, 0.1);
  }
  milestone(): void {
    this.noise(1.8, 0.07, 1400, "bandpass", 0.5, 0.05, 0.45); // crowd cheer swell
    [0, 4, 7, 12].forEach((n, i) => this.bell(523 * Math.pow(2, n / 12), 0.7, 0.08, i * 0.09));
    this.tone(130.81, 1.2, "triangle", 0.08, 0, 0);
  }
  /** A new sky layer (Skyrise): an airy rising chime that starts higher the higher you are,
   *  over a soft whoosh of wind. */
  layer(k: number): void {
    this.noise(1.1, 0.05, 900 + k * 300, "bandpass", 0.4, 0.05, 0.3);
    const base = 392 * Math.pow(2, (k * 2) / 12);
    [0, 5, 9, 12, 17].forEach((n, i) => this.bell(base * Math.pow(2, n / 12), 1.1, 0.055, 0.05 + i * 0.1, -0.6 + i * 0.3));
  }
  unlock(): void { [0, 7, 12, 16, 19].forEach((n, i) => this.bell(392 * Math.pow(2, n / 12), 0.8, 0.06, 0.4 + i * 0.07, (i / 4) * 1.2 - 0.6)); }
  star(): void { [0, 7, 12].forEach((n, i) => this.bell(1046 * Math.pow(2, n / 12), 0.6, 0.05, 0.2 + i * 0.08)); }
  coins(): void { [0, 4, 7, 12].forEach((n, i) => this.bell(1318 * Math.pow(2, n / 12), 0.25, 0.035, i * 0.055, Math.random() * 1.2 - 0.6)); }
  /** Ka-ching: a business level bought. `streak` counts quick buys in a row (0 for the
   *  first); each one rings a semitone higher, up to an octave. */
  buy(streak = 0): void {
    const up = Math.pow(2, Math.min(12, streak) / 12), pan = Math.random() * 0.6 - 0.3;
    // The drawer: a short metallic clack.
    this.noise(0.05, 0.05, 3200, "bandpass", 3, 0);
    this.tone(260 * up, 0.06, "triangle", 0.05, 0, 180);
    // The bell: two bright notes, a fourth apart.
    this.bell(1568 * up, 0.35, 0.06, 0.03, pan);
    this.bell(2093 * up, 0.5, 0.055, 0.09, -pan);
    this.bell(4186 * up, 0.2, 0.012, 0.09, -pan);
  }
  /** The cash register for "Sell now": keys, the drawer sliding out and one low ding. */
  register(): void {
    this.noise(0.03, 0.04, 2600, "bandpass", 4, 0);
    this.noise(0.03, 0.04, 2900, "bandpass", 4, 0.045);
    this.noise(0.12, 0.05, 900, "bandpass", 1.5, 0.09, 0.01, 400);
    this.bell(1046, 0.45, 0.06, 0.1);
    this.bell(1318, 0.35, 0.025, 0.1, 0.3);
  }
  /** A speed milestone: a rising whoosh into a quick bright run and a high sparkle. */
  speedUp(): void {
    this.noise(0.45, 0.05, 600, "bandpass", 1.2, 0, 0.2, 4200);
    this.tone(220, 0.4, "sawtooth", 0.025, 0, 880);
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(784 * Math.pow(2, n / 12), 0.45, 0.05, 0.28 + i * 0.035, (i / 6) * 1.2 - 0.6));
    this.bell(3136, 0.9, 0.025, 0.55, 0.4);
    this.thud(0.4);
  }
  /** A little fanfare for a premium purchase. */
  purchase(): void {
    [0, 4, 7, 12].forEach((n, i) => this.tone(392 * Math.pow(2, n / 12), 0.5, "triangle", 0.06, i * 0.09));
    [12, 16, 19, 24].forEach((n, i) => this.bell(392 * Math.pow(2, n / 12), 1.2, 0.05, 0.4 + i * 0.07, (i / 3) * 1.2 - 0.6));
    this.noise(1, 0.02, 8000, "highpass", 0.5, 0.4, 0.2);
  }
  /** Distant thunder: a low rumble that rolls in. */
  thunder(): void {
    this.noise(2.6, 0.22, 140, "lowpass", 0.8, 0, 0.08, 60);
    this.noise(1.2, 0.08, 900, "lowpass", 0.6, 0.05, 0.02, 200);
  }
  wind(): void { this.noise(1.8, 0.08, 500, "lowpass", 1, 0, 0.6); }
  rewind(): void { this.tone(160, 0.5, "sawtooth", 0.04, 0, 900); this.bell(640, 0.6, 0.06, 0.1); this.noise(0.5, 0.04, 400, "bandpass", 1, 0, 0.1, 3000); }
  win(): void { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(523 * Math.pow(2, n / 12), 0.8, 0.07, i * 0.07, (i / 6) * 1.2 - 0.6)); }
  // (Losing is softer than winning: a few dB below the win fanfare, not as loud as it.)
  fail(): void { this.tone(260, 0.6, "sawtooth", 0.035, 0, 60); this.tone(130, 0.5, "triangle", 0.13, 0.05, 50); this.noise(0.6, 0.035, 300, "lowpass", 1, 0.05); }
}
