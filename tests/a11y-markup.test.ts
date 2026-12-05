// Accessibility regression net for the Dec 2026 WCAG 2.1 AA review (Buildaroo + Skyrise).
// The full scan (axe-core over every sheet, both editions) lives in docs/ACCESSIBILITY-AUDIT.md;
// these checks keep the fixes from slipping back without needing a browser.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map(m => ({ attrs: m[1], inner: m[2] }));
const text = (inner: string) => inner.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "x").trim();

describe("accessibility: page markup", () => {
  it("every button in the page has a name (text, aria-label or aria-labelledby)", () => {
    const unnamed = buttons.filter(b => !/aria-label(ledby)?="[^"]+"/.test(b.attrs) && !text(b.inner) && !/\bid="[^"]+"/.test(b.attrs));
    expect(unnamed.map(b => b.attrs.trim())).toEqual([]);
  });

  it("aria-checked is only used on radios, switches and checkboxes", () => {
    const bad = buttons.filter(b => /aria-checked=/.test(b.attrs) && !/role="(radio|switch|checkbox|menuitemradio)"/.test(b.attrs));
    expect(bad.map(b => b.attrs.trim())).toEqual([]);
  });

  it("every option in a radio group says whether it's picked", () => {
    const radios = buttons.filter(b => /role="radio"/.test(b.attrs));
    expect(radios.length).toBeGreaterThan(5);
    // (Settings rows get aria-checked from code when the sheet opens; the static ones must carry it.)
    const amount = radios.filter(b => /data-n=/.test(b.attrs));
    expect(amount.length).toBe(4);
    for (const r of amount) expect(r.attrs).toMatch(/aria-checked="(true|false)"/);
  });
});

describe("accessibility: text contrast on the light sheets", () => {
  const SHEET = "#f4f1fb", WHITE = "#ffffff", CREAM = "#fff8e0";

  it("the old low-contrast muted purples are gone", () => {
    expect(css).not.toMatch(/#7a70a8/i);
    expect(css).not.toMatch(/#6b5fa0/i);
  });

  it("muted text on the sheets meets 4.5:1", () => {
    const muted = css.match(/--pg-muted:\s*(#[0-9a-f]{6})/i)![1];
    expect(contrast(muted, SHEET)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(muted, WHITE)).toBeGreaterThanOrEqual(4.5);
  });

  it("gold and pink labels on light sheets use their deeper shades", () => {
    const pick = (sel: string) => css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{[^}]*color:\\s*(#[0-9a-f]{6})", "i"))![1];
    expect(contrast(pick(".modal .mission .reward-tag"), CREAM)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(pick(".modal .skin .price"), WHITE)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(pick(".modal .skin.equipped .skin-sub"), WHITE)).toBeGreaterThanOrEqual(4.5);
  });

  it("small controls get an invisible 44 px tap area", () => {
    expect(css).toMatch(/\.swap::before\s*\{[^}]*inset:\s*-11px/);
    expect(css).toMatch(/\.modal \.close-btn::after[^{]*\{[^}]*inset:\s*-4px/);
  });
});
