// "Share my city": a postcard of the town to send to friends. It's a 4:5 picture (the size
// feeds and chats show best): the town as it looks right now in a white frame, the City
// Hall's level and title, the town's name, its people and income (and this week's contest
// rank when there is one), with the Buildaroo logo. A preview sheet shows it first; Share
// sends it to the phone's own share sheet (Capacitor, see native.ts nativeShare via the
// host's sharePicture), the browser's, or saves it.
//
// Reachable from the City Hall's level-up card, Me ▸ Profile and the scrapbook (from City
// Hall level 2, like photo mode).
import { amount, coins } from "../data/tycoon";
import { HAS_CITY } from "../edition";
import { getLang, t } from "../i18n";
import type { SaveData } from "../logic/save";
import { townPeople } from "../logic/props";
import { hallLevel, perSecond } from "../logic/tycoon";
import type { Sound } from "../sound";
import { track } from "../stats";
import { $, esc, openModal, toast, wireModal } from "./dom";
import { hallTitle } from "./mayor";
import { photoFileName, photoUnlocked } from "./photo";
import { contestStanding } from "./contest";

export interface ShareCardHost {
  readonly save: SaveData;
  readonly sound: Sound;
  /** The town as it looks right now, full size. */
  townShot(): HTMLCanvasElement | null;
  sharePicture(blob: Blob, text: string, name?: string): Promise<void>;
}

/** What the card says (pure). */
export interface CardInfo { city: string; hall: number; title: string; people: string; income: string; rank: string; date: string }

export function cardInfo(s: SaveData, rank: { rank: number; total: number } | null, now = Date.now()): CardInfo {
  const hall = hallLevel(s);
  let date = "";
  try { date = new Intl.DateTimeFormat(getLang(), { day: "numeric", month: "short", year: "numeric" }).format(new Date(now)); } catch { /* no Intl */ }
  const name = (s.cityName || t("My city")).trim().replace(/\s+/g, " ");
  return {
    city: name.length > 22 ? `${name.slice(0, 21)}…` : name,
    hall, title: t(hallTitle(hall)),
    people: amount(townPeople(s)),
    income: `${coins(perSecond(s, now, false))}/s`,
    rank: rank && rank.rank > 0 ? `#${rank.rank}` : "",
    date,
  };
}

/** The words sent along with the picture. */
export const shareText = (i: CardInfo): string =>
  t("Look at my city {name} in Buildaroo! City Hall level {n} ({title}) with {people} people.", { name: i.city, n: i.hall, title: i.title, people: i.people });

const W = 1080, H = 1350;
const INK = "#2a1f5c", SOFT = "#6a5aa8";

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** A gentle hilltop town, for when there's no picture of the real one (no 3D on this device). */
function drawPlaceholder(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, "#8fd3ff"); sky.addColorStop(1, "#dff4ff");
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  g.fillStyle = "#7fcf6a";
  g.beginPath(); g.ellipse(x + w / 2, y + h * 1.05, w * 0.75, h * 0.42, 0, 0, Math.PI * 2); g.fill();
  const cols = ["#ff8a5b", "#ffd166", "#8a5cff", "#4fc3f7", "#ff5f8b"];
  for (let i = 0; i < 9; i++) {
    const bw = w * 0.07, bh = h * (0.12 + ((i * 37) % 5) * 0.05), bx = x + w * 0.14 + i * w * 0.08, by = y + h * 0.74 - bh;
    g.fillStyle = cols[i % cols.length]; g.fillRect(bx, by, bw, bh);
    g.fillStyle = "rgba(255,255,255,.7)";
    for (let r = by + 14; r < by + bh - 14; r += 26) g.fillRect(bx + bw * 0.25, r, bw * 0.5, 10);
  }
}

/** The postcard itself. `logo`: the app icon, if it loaded. */
export function drawShareCard(src: HTMLCanvasElement | null, info: CardInfo, logo: CanvasImageSource | null): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  // Paper, warm at the top and lilac at the bottom.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#fff6df"); bg.addColorStop(1, "#f1e8ff");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // Confetti dots along the edges.
  const dots = ["#ff8a5b", "#ffd166", "#8a5cff", "#4fc3f7", "#ff5f8b", "#5ed39a"];
  for (let i = 0; i < 46; i++) {
    const a = (i * 137.5) % 360, edge = i % 4, k = ((i * 53) % 100) / 100;
    const x = edge === 0 ? 18 + k * 24 : edge === 1 ? W - 42 + k * 24 : k * W, y = edge < 2 ? k * H : edge === 2 ? 14 + (a % 20) : H - 30 + (a % 20);
    g.fillStyle = dots[i % dots.length]; g.globalAlpha = 0.55;
    g.beginPath(); g.arc(x, y, 5 + (i % 3) * 2, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  // Header: logo and wordmark, the date on the right.
  const ls = 86, lx = 64, ly = 40;
  g.save(); round(g, lx, ly, ls, ls, 22); g.clip();
  if (logo) g.drawImage(logo, lx, ly, ls, ls);
  else { g.fillStyle = "#8a5cff"; g.fillRect(lx, ly, ls, ls); g.fillStyle = "#fff"; g.font = "400 56px Bungee, Impact, sans-serif"; g.textAlign = "center"; g.fillText("B", lx + ls / 2, ly + 66); g.textAlign = "left"; }
  g.restore();
  g.fillStyle = INK; g.textBaseline = "alphabetic";
  g.font = "400 50px Bungee, Impact, sans-serif";
  g.fillText("BUILDAROO", lx + ls + 22, ly + 62);
  g.fillStyle = SOFT; g.font = "700 26px Figtree, system-ui, sans-serif"; g.textAlign = "right";
  g.fillText(info.date, W - 64, ly + 58);
  g.textAlign = "left";

  // The photo, in a white frame with a soft shadow.
  const px = 64, py = 156, pw = W - 128, ph = 820, fr = 14;
  g.save(); g.shadowColor = "rgba(60, 30, 120, 0.28)"; g.shadowBlur = 36; g.shadowOffsetY = 14;
  g.fillStyle = "#fff"; round(g, px - fr, py - fr, pw + fr * 2, ph + fr * 2, 40); g.fill(); g.restore();
  g.save(); round(g, px, py, pw, ph, 28); g.clip();
  if (src && src.width && src.height) {
    // The middle of the screen (above the bottom bar, below the top row), filling the frame.
    const top = src.height * 0.08, avail = src.height * 0.8, k = Math.max(pw / src.width, ph / avail);
    const sw = pw / k, sh = ph / k;
    g.drawImage(src, (src.width - sw) / 2, top + (avail - sh) / 2, sw, sh, px, py, pw, ph);
  } else drawPlaceholder(g, px, py, pw, ph);
  // A little light from the top, like a postcard's gloss.
  const gloss = g.createLinearGradient(0, py, 0, py + ph);
  gloss.addColorStop(0, "rgba(255,255,255,0.10)"); gloss.addColorStop(0.5, "rgba(255,255,255,0)"); gloss.addColorStop(1, "rgba(40,20,90,0.18)");
  g.fillStyle = gloss; g.fillRect(px, py, pw, ph);
  g.restore();

  // The City Hall ribbon, half over the photo's bottom edge.
  const ribbon = `${t("City Hall Lv {n}", { n: info.hall })}  ·  ${info.title}`.toUpperCase();
  g.font = "400 34px Bungee, Impact, sans-serif";
  const rw = Math.min(pw - 40, g.measureText(ribbon).width + 80), rx = (W - rw) / 2, ry = py + ph - 32;
  const rg = g.createLinearGradient(rx, 0, rx + rw, 0);
  rg.addColorStop(0, "#ffcf3a"); rg.addColorStop(0.6, "#ff8a2b"); rg.addColorStop(1, "#ff5f8b");
  g.save(); g.shadowColor = "rgba(160, 60, 0, 0.35)"; g.shadowOffsetY = 6; g.shadowBlur = 0;
  g.fillStyle = rg; round(g, rx, ry, rw, 68, 34); g.fill(); g.restore();
  g.fillStyle = "#fff"; g.textAlign = "center";
  g.fillText(ribbon, W / 2, ry + 47, rw - 40);

  // The town's name.
  g.fillStyle = INK;
  g.font = "400 82px Bungee, Impact, sans-serif";
  g.fillText(info.city.toUpperCase(), W / 2, ry + 168, W - 120);

  // Its numbers, as tiles.
  const tiles = [
    { big: info.people, small: t("people") },
    { big: info.income, small: t("income") },
    ...(info.rank ? [{ big: info.rank, small: t("this week") }] : []),
  ];
  const gap = 22, tw = (W - 128 - gap * (tiles.length - 1)) / tiles.length, ty = ry + 200, th = 112;
  tiles.forEach((tl, i) => {
    const tx = 64 + i * (tw + gap);
    g.fillStyle = "rgba(255,255,255,0.85)"; round(g, tx, ty, tw, th, 26); g.fill();
    g.strokeStyle = "rgba(138, 92, 255, 0.25)"; g.lineWidth = 3; g.stroke();
    g.fillStyle = INK; g.font = "400 44px Bungee, Impact, sans-serif";
    g.fillText(tl.big, tx + tw / 2, ty + 58, tw - 24);
    g.fillStyle = SOFT; g.font = "800 24px Figtree, system-ui, sans-serif";
    g.fillText(tl.small.toUpperCase(), tx + tw / 2, ty + 92, tw - 24);
  });
  g.fillStyle = SOFT; g.font = "700 26px Figtree, system-ui, sans-serif";
  g.fillText(t("Built in Buildaroo · build your own city!"), W / 2, H - 40, W - 120);
  g.textAlign = "left";
  return c;
}

/** The app icon, for the card's corner (null if it can't load in time). */
function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise(res => {
    const img = new Image();
    const done = (ok: boolean) => res(ok ? img : null);
    img.onload = () => done(true);
    img.onerror = () => done(false);
    window.setTimeout(() => done(img.complete && img.naturalWidth > 0), 1500);
    img.src = "icon-192.png";
  });
}

/** The share button's look (the same as photo mode's in the scrapbook). */
const buttonHtml = (): string => `<span aria-hidden="true">📮</span><span><b>${esc(t("Share my city"))}</b><small>${esc(t("A postcard of your town to send to friends"))}</small></span>`;

export class ShareCard {
  private blob: Blob | null = null;
  private info: CardInfo | null = null;
  private busy = false;

  constructor(private readonly host: ShareCardHost) {
    if (!HAS_CITY) return;
    // Me ▸ Profile and the scrapbook get a "Share my city" button.
    const add = (id: string, before: Node | null, parent: Element | null) => {
      if (!parent) return;
      const b = document.createElement("button");
      b.type = "button"; b.id = id; b.className = "photo-go share-go"; b.hidden = true;
      b.innerHTML = buttonHtml();
      b.addEventListener("click", () => { this.host.sound.click(); void this.open(id); });
      parent.insertBefore(b, before);
    };
    const stats = document.getElementById("profile-stats");
    add("share-city-me", stats, stats?.parentElement ?? null);
    const photo = document.getElementById("photo-go");
    add("share-city-scrap", photo?.nextSibling ?? null, photo?.parentElement ?? null);
    // The preview sheet.
    const m = document.createElement("div");
    m.id = "share-card"; m.className = "modal"; m.hidden = true;
    m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-labelledby", "sc-title");
    m.innerHTML = `<div class="sheet sc-sheet">
      <div class="sheet-top"><div class="sheet-head"><div><h2 id="sc-title">${esc(t("Share my city"))}</h2><p>${esc(t("Show your friends what you built"))}</p></div><button type="button" class="close-btn" aria-label="${esc(t("Close"))}">×</button></div></div>
      <div class="sc-frame"><img id="sc-img" alt=""><p class="sc-wait" id="sc-wait">${esc(t("Loading…"))}</p></div>
      <button type="button" class="btn btn-primary sc-go" id="sc-go">${esc(t("📤 Share"))}</button>
    </div>`;
    document.body.append(m);
    wireModal(m);
    $("sc-go").addEventListener("click", () => void this.send());
  }

  /** Shows the buttons once sharing is open (City Hall level 2, like photo mode). */
  sync(): void {
    const on = HAS_CITY && photoUnlocked(this.host.save);
    for (const id of ["share-city-me", "share-city-scrap"]) { const b = document.getElementById(id); if (b) b.hidden = !on; }
  }

  /** Makes the postcard and shows it with its Share button. `from`: which button (for stats). */
  async open(from: string): Promise<void> {
    if (!HAS_CITY || this.busy) return;
    this.busy = true;
    track("share_card", { from }, false);
    const m = $("share-card"), img = $<HTMLImageElement>("sc-img");
    img.hidden = true; $("sc-wait").hidden = false;
    // (The town is drawn now, before the sheet covers it.)
    const shot = this.host.townShot();
    openModal(m);
    try {
      try { await Promise.all([document.fonts?.load("400 40px Bungee"), document.fonts?.load("700 20px Figtree")]); } catch { /* fonts later */ }
      const info = cardInfo(this.host.save, contestStanding());
      const card = drawShareCard(shot, info, await loadLogo());
      const blob = await new Promise<Blob | null>(r => card.toBlob(r, "image/png"));
      if (!blob) { toast(t("Photos can't be taken on this device")); return; }
      this.blob = blob; this.info = info;
      if (img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
      img.src = URL.createObjectURL(blob);
      img.alt = t("A postcard of {name}", { name: info.city });
      img.hidden = false; $("sc-wait").hidden = true;
    } finally { this.busy = false; }
  }

  private async send(): Promise<void> {
    if (!this.blob || !this.info) return;
    this.host.sound.click();
    track("share_card_sent", {}, false);
    await this.host.sharePicture(this.blob, shareText(this.info), photoFileName(this.info.city));
  }
}
