// Faster launch on old phones: start-up moments (the rank visit, the scrapbook picture)
// count from the first frame, not from behind the splash.
import { afterEach, describe, expect, it, vi } from "vitest";
import { afterScene } from "../src/ui/sceneready";

describe("afterScene", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("runs after the delay at once when there's no 3D scene to wait for", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    afterScene(2500, fn);
    vi.advanceTimersByTime(2499);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledOnce();
  });

  it("counts the delay from when the 3D scene is first on screen", () => {
    vi.useFakeTimers();
    const classes = new Set(["webgl"]);
    let changed: (() => void) | null = null;
    vi.stubGlobal("document", { body: { classList: { contains: (c: string) => classes.has(c) } } });
    vi.stubGlobal("MutationObserver", class { constructor(cb: () => void) { changed = cb; } observe() { /* fake */ } disconnect() { changed = null; } });
    const fn = vi.fn();
    afterScene(1000, fn);
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
    classes.add("scene-ready");
    changed!();
    expect(changed).toBeNull();
    vi.advanceTimersByTime(999);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledOnce();
  });
});
