// "Does this screen look finished?" Automatic checks for the glitches people notice first:
// broken words (undefined, NaN), emoji (the design rule says line icons only), content wider than the
// phone, text cut off, things overlapping, and buttons too small for a thumb (Apple: 44 x 44 pt).
import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

export type Issue = { rule: string; detail: string };

export async function layoutIssues(page: Page): Promise<Issue[]> {
  return page.evaluate(() => {
    const out: { rule: string; detail: string }[] = [];
    const vw = document.documentElement.clientWidth;
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05 && !el.closest("[hidden],[inert]");
    };
    const name = (el: Element) => (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.textContent || el.id || el.tagName).trim().replace(/\s+/g, " ").slice(0, 50);
    const root = document.querySelector("#sheet:not([hidden])") ? document.querySelector("#sheet")! : document.body;

    // 1. Broken values shown to the person.
    const text = (root as HTMLElement).innerText || "";
    for (const bad of ["undefined", "NaN", "[object Object]", "null g", "Infinity", "Invalid Date"]) {
      if (text.includes(bad)) out.push({ rule: "broken-text", detail: `shows "${bad}": …${text.slice(Math.max(0, text.indexOf(bad) - 40), text.indexOf(bad) + 20).replace(/\s+/g, " ")}…` });
    }
    // 2. Emoji (Dec 11 design rule: no emoji anywhere, line icons only).
    const emoji = text.match(/\p{Extended_Pictographic}/gu);
    if (emoji) out.push({ rule: "emoji", detail: `emoji on screen: ${[...new Set(emoji)].join(" ")}` });
    // 3. Sideways scrolling.
    if (document.documentElement.scrollWidth > vw + 1) out.push({ rule: "overflow-x", detail: `page is ${document.documentElement.scrollWidth}px wide on a ${vw}px phone` });
    const all = [...root.querySelectorAll<HTMLElement>("*")].filter(visible);
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && getComputedStyle(el.parentElement || el).overflowX === "visible" && !el.closest(".scroller,[class*=scroll]") && !el.closest('[aria-hidden="true"]')) {
        // Decorative art (aria-hidden: sky, sun, clouds, sea) may run past the edge on purpose; the real sun moves
        // across the sky through the day, so at ~3 PM its glow ellipse sits 2px past the right edge (Dec 16).
        out.push({ rule: "off-screen", detail: `"${name(el)}" runs ${Math.round(r.right - vw)}px past the right edge` });
      }
    }
    // 4. Text cut off without an ellipsis.
    for (const el of all) {
      const s = getComputedStyle(el);
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      if (el.clientWidth <= 1 && (el.closest(".sr-only,[aria-live]") || (s.position === "absolute" && el.clientHeight <= 1))) continue; // a 1 x 1 px screen-reader-only label or announcer, hidden on purpose
      if ((s.overflow === "hidden" || s.overflowX === "hidden") && el.scrollWidth > el.clientWidth + 2 && s.textOverflow !== "ellipsis") {
        out.push({ rule: "clipped-text", detail: `"${name(el)}" is cut off (${el.scrollWidth}px of text in ${el.clientWidth}px)` });
      }
    }
    // 5. Tap targets.
    const targets = all.filter((el) => el.matches("button, a[href], [role=button], [role=radio], input:not([type=hidden]), select, textarea, summary, label.toggle"));
    for (const el of targets) {
      const r = el.getBoundingClientRect();
      if (el.matches("a[href]") && el.closest("p")) continue; // links inside a sentence are exempt (WCAG 2.5.8 inline exception)
      if (r.width < 44 - 0.5 || r.height < 44 - 0.5) {
        // Smaller visuals are fine if the tappable area is padded out by a pseudo-element; check what is hit at the edges.
        out.push({ rule: "tap-target", detail: `"${name(el)}" is ${Math.round(r.width)}x${Math.round(r.height)}pt (needs 44x44)` });
      }
    }
    // 6. Tappable things on top of each other.
    for (let i = 0; i < targets.length; i++) for (let j = i + 1; j < targets.length; j++) {
      const a = targets[i], b = targets[j];
      if (a.contains(b) || b.contains(a)) continue;
      // Content scrolling under a fixed bar is normal; only things in the same layer can collide.
      const fixed = (el: Element) => { for (let e: Element | null = el; e; e = e.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(e).position)) return e; return null; };
      if (fixed(a) !== fixed(b)) continue;
      const A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
      const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left), oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (ox > 4 && oy > 4) out.push({ rule: "overlap", detail: `"${name(a)}" overlaps "${name(b)}"` });
    }
    // 7. Fixed tab bar hiding the last thing on the screen.
    const tabs = document.querySelector<HTMLElement>("#tabs:not([hidden])");
    if (tabs && root === document.body) {
      const last = [...document.querySelectorAll<HTMLElement>("#screen > *")].filter(visible).pop();
      if (last) {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const lr = last.getBoundingClientRect(), tr = tabs.getBoundingClientRect();
        if (lr.bottom > tr.top + 2) out.push({ rule: "hidden-under-tabs", detail: `"${name(last)}" sits under the tab bar at the bottom of the page` });
        window.scrollTo(0, 0);
      }
    }
    // 8. A word broken in the middle: its box is squeezed ("Shot day" stood one letter per line on Dec 23, and no rule saw it).
    // Not visible(): the squeezed box can be 0 px wide while its letters still show.
    const shown = (el: Element) => { const s = getComputedStyle(el); return el.getBoundingClientRect().height > 0 && s.visibility !== "hidden" && Number(s.opacity) > 0.05 && !el.closest("[hidden],[inert]"); };
    const forReaders = (el: Element | null) => { for (; el && el !== root; el = el.parentElement) if ((el as HTMLElement).offsetWidth === 1 && getComputedStyle(el).position === "absolute") return true; return false; };
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || !shown(el) || el.closest("script,style,textarea,select,.sr-only,[aria-hidden=true]") || forReaders(el)) continue;
      for (const m of n.textContent!.matchAll(/[\p{L}\p{N}']{2,24}/gu)) {
        const at = (i: number) => { const g = document.createRange(); g.setStart(n!, m.index! + i); g.setEnd(n!, m.index! + i + 1); return g.getBoundingClientRect(); };
        const a = at(0), b = at(m[0].length - 1);
        if (a.height && b.height && b.top > a.top + a.height * 0.6) out.push({ rule: "squeezed-text", detail: `the word "${m[0]}" in "${name(el)}" breaks over two lines (${Math.round(el.getBoundingClientRect().width)}px wide)` });
      }
    }
    // De-duplicate.
    const seen = new Set<string>();
    return out.filter((i) => { const k = i.rule + i.detail; if (seen.has(k)) return false; seen.add(k); return true; });
  });
}

/** WCAG 2.2 AA with axe-core: contrast, labels, names, roles. Serious and critical only fail the gate. */
export async function a11yIssues(page: Page): Promise<Issue[]> {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ rule: `a11y:${v.id}`, detail: `${v.help} (${v.nodes.length}x) e.g. ${v.nodes[0]?.target.join(" ")}${v.nodes[0]?.any?.[0]?.message ? `: ${v.nodes[0].any[0].message}` : ""}` }));
}
