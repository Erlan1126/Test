// Translations. English text is the key, so English needs no dictionary and any string
// without a translation falls back to English. `{name}` placeholders are filled from `vars`.
import { DE } from "./i18n/de";
import { ES } from "./i18n/es";
import { FR } from "./i18n/fr";
import { PT } from "./i18n/pt";
import { GAME_NAME } from "./edition";

export type Lang = "en" | "es" | "pt" | "fr" | "de";
export const LANGS: Lang[] = ["en", "es", "pt", "fr", "de"];
export type LangSetting = "auto" | Lang;

const DICTS: Record<Lang, Record<string, string> | null> = { en: null, es: ES, pt: PT, fr: FR, de: DE };

// English until the app picks a language, so the rules and tests always start the same.
let lang: Lang = "en";

export const getLang = (): Lang => lang;

/** The device's language, as one this game speaks. */
export function deviceLang(list: readonly string[] = browserLangs()): Lang {
  for (const l of list) {
    const code = l.toLowerCase().split(/[-_]/)[0];
    if ((LANGS as string[]).includes(code)) return code as Lang;
  }
  return "en";
}

function browserLangs(): string[] {
  try {
    if (typeof navigator === "undefined") return [];
    return navigator.languages?.length ? [...navigator.languages] : navigator.language ? [navigator.language] : [];
  } catch {
    return [];
  }
}

export const resolveLang = (setting: LangSetting): Lang => (setting === "auto" ? deviceLang() : setting);

/** Switches the language. Returns true when it changed. */
export function setLang(l: Lang): boolean {
  const changed = l !== lang;
  lang = l;
  if (typeof document !== "undefined") document.documentElement.lang = l;
  return changed;
}

/** Fills `{name}` placeholders from `vars`. `{game}` is always the game's name (Buildaroo, or
 *  Skyrise in the tower game's own build), so shared text never names the wrong game. */
const fill = (s: string, vars?: Record<string, string | number>): string =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (vars && k in vars ? String(vars[k]) : k === "game" ? GAME_NAME : m));

/** Translates English text into the current language. */
export function t(key: string, vars?: Record<string, string | number>): string {
  return fill(DICTS[lang]?.[key] ?? derived(key) ?? key, vars);
}

/** Names made from a template and a translated name ("Big Fish Market" = "Big {name}" with
 *  "Fish Market"): the districts' businesses grow through these, so each language needs the
 *  templates and the names, not every combination. Only when both parts are translated. */
const DERIVED: [string, string][] = [["Big ", ""], ["Grand ", ""], ["", " Plaza"], ["", " Empire"], ["", " Megatower"], ["", " Tower"], ["", " Sky Wonder"]];
function derived(key: string): string | undefined {
  const d = DICTS[lang];
  if (!d) return undefined;
  for (const [pre, post] of DERIVED) {
    if (!key.startsWith(pre) || !key.endsWith(post) || key.length <= pre.length + post.length) continue;
    const name = key.slice(pre.length, key.length - post.length), tpl = d[`${pre}{name}${post}`];
    if (tpl && d[name]) return tpl.replace("{name}", d[name]);
  }
  return undefined;
}

/** Picks the singular or plural English key by `n`, then translates it. `{n}` is filled in. */
export function tn(n: number, one: string, other: string, vars?: Record<string, string | number>): string {
  return t(n === 1 ? one : other, { n, ...vars });
}

/** The dictionary for a language (for tests). */
export const dictionary = (l: Lang): Record<string, string> => DICTS[l] ?? {};

// ---------- The page's fixed text ----------

/** English originals of the page's static text and attributes, read once. */
let staticText: { node: Text; en: string }[] | null = null;
let staticAttrs: { el: Element; attr: string; en: string }[] = [];
let staticHtml: { el: HTMLElement; en: string }[] = [];
const ATTRS = ["aria-label", "placeholder", "title"];

function collect(): void {
  staticText = [];
  staticAttrs = [];
  staticHtml = [];
  // Elements whose markup must move as a whole (word order differs between languages).
  document.querySelectorAll<HTMLElement>("[data-i18n-html]").forEach(el => staticHtml.push({ el, en: el.innerHTML.trim() }));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      const p = n.parentElement;
      if (!p || p.closest("script,style,svg,[data-i18n-html]")) return NodeFilter.FILTER_REJECT;
      return n.nodeValue?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) staticText.push({ node: n as Text, en: n.nodeValue! });
  document.body.querySelectorAll("*").forEach(el => {
    for (const attr of ATTRS) { const v = el.getAttribute(attr); if (v) staticAttrs.push({ el, attr, en: v }); }
  });
}

/** A last touch on the page's fixed text after translating it (Buildaroo: the player's own
 *  city name in place of the default "Skyhaven", see logic/townname.ts). */
let domRewrite: (text: string) => string = x => x;
export function setDomRewrite(fn: (text: string) => string): void { domRewrite = fn; }

/** Puts the page's fixed text (from index.html) into the current language. Text the game
 *  writes later is translated where it's written. */
export function translateDom(): void {
  if (typeof document === "undefined") return;
  if (!staticText) collect();
  for (const { node, en } of staticText!) {
    if (!node.isConnected) continue;
    const key = en.trim(), lead = en.slice(0, en.indexOf(key)), tail = en.slice(en.indexOf(key) + key.length);
    node.nodeValue = lead + domRewrite(t(key)) + tail;
  }
  for (const { el, attr, en } of staticAttrs) el.setAttribute(attr, domRewrite(t(en)));
  for (const { el, en } of staticHtml) el.innerHTML = t(en);
}
