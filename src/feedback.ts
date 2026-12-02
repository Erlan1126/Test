// "Send feedback" (Settings, and the Me tab's Settings page): a tester writes what happened,
// picks how bad it was, and the note goes to our server with what we'd otherwise have to ask
// for: the app version, the phone, the City Hall level, the island, the graphics mode and the
// last errors on this device. It's posted to the same anonymous /diag endpoint as crash
// reports (kind "feedback"), and the daily fix list (scripts/fix-list.mjs) ranks it with the
// testers' bug log. Nothing personal is sent: a name only if the tester types one.
import { SERVER_URL } from "./data/server";
import type { SaveData } from "./logic/save";
import { hallLevel } from "./logic/tycoon";
import { movesMade } from "./logic/prestige";

/** How bad it was. `label` is in the words the fix list ranks by (severityOf). */
export const FB_BAD = [
  { id: "crash", icon: "💥", name: "Crashed or froze", label: "Crashed or froze" },
  { id: "stuck", icon: "🚧", name: "I got stuck", label: "Couldn't continue" },
  { id: "annoying", icon: "😣", name: "Annoying", label: "Annoying" },
  { id: "small", icon: "🔍", name: "Looks wrong", label: "Small detail" },
  { id: "idea", icon: "💡", name: "Idea", label: "Just an idea" },
] as const;
export type FbBad = (typeof FB_BAD)[number]["id"];

export const FB_MAX = 2000;
const NAME_MAX = 40;

export interface FbInfo {
  game: string;
  version: string;
  device: string;
  ua: string;
  screen: string;
  recent: { at: string; msg: string; where: string }[];
}

/** What goes with the note, read from the save and the device. */
export interface FbContext {
  app: string;
  device: string;
  os: string;
  hall: number;
  island: number;
  islandsDone: number;
  graphics: string;
  lang: string;
  screen: string;
  errors: string[];
}

/** The phone's system, e.g. "iOS 18.1" or "Android 14", from the browser's user agent. */
export function osOf(ua: string): string {
  const ios = /(?:iPhone|iPad|CPU) OS (\d+)[_.](\d+)/.exec(ua);
  if (ios) return `iOS ${ios[1]}.${ios[2]}`;
  const and = /Android (\d+(?:\.\d+)?)/.exec(ua);
  if (and) return `Android ${and[1]}`;
  if (/Mac OS X/.test(ua)) return "macOS";
  if (/Windows/.test(ua)) return "Windows";
  return "";
}

/** The graphics the town is drawn with: the setting, and Smooth when Auto or battery saver
 *  picked it. */
export function graphicsOf(st: SaveData["settings"]): string {
  const name = { auto: "Auto", high: "High", low: "Smooth" }[st.quality] ?? st.quality;
  const smooth = st.quality !== "low" && (st.saver || (st.quality === "auto" && st.autoLow));
  return `${name}${smooth ? " (Smooth)" : ""}${st.saver ? ", battery saver" : ""}`;
}

export function feedbackContext(s: SaveData, info: FbInfo, lang = ""): FbContext {
  return {
    app: `${info.game === "skyrise" ? "Skyrise" : "Buildaroo"} ${info.version}`,
    device: info.device,
    os: osOf(info.ua),
    hall: hallLevel(s),
    island: movesMade(s) + 1,
    islandsDone: Math.max(0, s.islands ?? 0),
    graphics: graphicsOf(s.settings),
    lang,
    screen: info.screen,
    // In the fix list's error-report format: "<time>  <message>  (<where>)", newest last.
    errors: info.recent.slice(-5).map(r => `${r.at}  ${r.msg}${r.where ? `  (${r.where})` : ""}`),
  };
}

/** The context as short lines, shown to the tester before sending ("This goes with it"). */
export function contextLines(c: FbContext): string[] {
  return [
    c.app,
    [c.device, c.os].filter(Boolean).join(" · "),
    `City Hall ${c.hall} · island ${c.island}`,
    `Graphics ${c.graphics}`,
    c.errors.length ? `${c.errors.length} recent error${c.errors.length > 1 ? "s" : ""}` : "No errors so far",
  ].filter(Boolean);
}

/** One /diag item: kind "feedback", the first words as its message, the rest in data. */
export function feedbackItem(bad: FbBad, text: string, name: string, tester: string, c: FbContext): { kind: "feedback"; msg: string; data: Record<string, unknown> } {
  const body = text.trim().slice(0, FB_MAX);
  const label = FB_BAD.find(b => b.id === bad)?.label ?? "";
  return {
    kind: "feedback",
    msg: body.slice(0, 300),
    data: { bad: label, text: body, name: name.trim().slice(0, NAME_MAX), tester, ...c },
  };
}

// ---------- Sending ----------

const PENDING = "buildaroo.feedback";
const TESTER = "buildaroo.tester";

/** A random id for this install, so the fix list can tell one tester from three (it isn't
 *  the player id and isn't linked to the save). */
export function testerId(store: Pick<Storage, "getItem" | "setItem"> | undefined = safeStorage()): string {
  let id = "";
  try { id = store?.getItem(TESTER) ?? ""; } catch { /* blocked */ }
  if (!/^[a-z0-9]{8}$/.test(id)) {
    id = Array.from({ length: 8 }, () => "abcdefghijkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 32)]).join("");
    try { store?.setItem(TESTER, id); } catch { /* blocked */ }
  }
  return id;
}

function safeStorage(): Storage | undefined {
  try { return typeof localStorage === "undefined" ? undefined : localStorage; } catch { return undefined; }
}

type Item = ReturnType<typeof feedbackItem>;
function pending(): Item[] {
  try { const v = JSON.parse(safeStorage()?.getItem(PENDING) ?? "[]"); return Array.isArray(v) ? v.slice(-10) : []; } catch { return []; }
}
function keep(items: Item[]): void {
  try { safeStorage()?.setItem(PENDING, JSON.stringify(items.slice(-10))); } catch { /* storage full */ }
}

/** Sends a note (and any that waited for a connection). "saved" means it's kept on the phone
 *  and goes the next time one is sent or the game opens online. */
export async function sendFeedback(item: Item | null, head: { v: string; dev: string }, post: typeof fetch = fetch): Promise<"sent" | "saved" | "off"> {
  const items = [...pending(), ...(item ? [item] : [])];
  if (!items.length) return "sent";
  if (!SERVER_URL) { keep(items); return "off"; }
  try {
    const res = await post(`${SERVER_URL.replace(/\/$/, "")}/diag`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ v: head.v, dev: head.dev, items: items.slice(-10) }),
    });
    if (!res.ok) throw new Error(String(res.status));
    keep([]);
    return "sent";
  } catch {
    keep(items);
    return "saved";
  }
}

/** The same note as plain text, for "Copy instead" when there's no connection. */
export function feedbackText(item: Item): string {
  const d = item.data as Record<string, unknown> & FbContext;
  return [
    `[${d.bad}] ${d.text}`,
    "",
    `${d.app} · ${d.device}${d.os ? ` · ${d.os}` : ""}`,
    `City Hall ${d.hall} · island ${d.island} · graphics ${d.graphics}${d.screen ? ` · ${d.screen}` : ""}`,
    ...(d.errors.length ? ["", ...d.errors] : []),
  ].join("\n");
}
