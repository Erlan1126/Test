// Accessibility settings that change how the whole game looks: colorblind-friendly special
// floors, larger text, and one-handed play (the pause button down by your thumb).
import { setColorblind } from "../data/skins";
import { HAS_CITY } from "../edition";
import type { Settings } from "../logic/save";

export function applyAccess(s: Pick<Settings, "colorblind" | "bigText" | "oneHand">): void {
  setColorblind(s.colorblind);
  const b = document.body.classList;
  b.toggle("colorblind", s.colorblind);
  // (Skyrise's own look for bigger text and one-handed play. Buildaroo draws them its own way
  // in applyA11y, on <html>: both at once would zoom its menus twice.)
  b.toggle("big-text", s.bigText && !HAS_CITY);
  b.toggle("one-hand", s.oneHand && !HAS_CITY);
}
