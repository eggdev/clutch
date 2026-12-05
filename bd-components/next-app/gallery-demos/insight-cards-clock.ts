/**
 * Fixes the clock for the insight-cards demo, on both pages. The charts draw
 * from `Date.now()` (their data ends at a `SNAPSHOT_END` read when the module
 * loads, and the x axis is placed from the clock), so two loads a second apart
 * draw different pixels. Here `Date.now()` stays at FIXED_BASE until a canvas
 * asks for its 2D context, then runs from FIXED_BASE by the time since that
 * canvas first asked, so each chart starts from the same instant. Import this
 * module FIRST in the demo, before `insight-cards`. The Effect twin is
 * `effect-app/src/gallery/insight-cards-clock.ts`; keep the two the same.
 */
const FIXED_BASE = 1767268800000 // 2026-01-01T12:00:00Z

if (typeof window !== "undefined" && typeof HTMLCanvasElement !== "undefined") {
  let t0: number | null = null
  const seen = new WeakSet<HTMLCanvasElement>()
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, ...args: Array<any>) {
    if (!seen.has(this)) {
      seen.add(this)
      t0 = performance.now()
    }
    return (getContext as any).apply(this, args)
  } as typeof HTMLCanvasElement.prototype.getContext
  Date.now = () => FIXED_BASE + (t0 === null ? 0 : performance.now() - t0)
}

export {}
