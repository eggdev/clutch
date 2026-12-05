/**
 * Fixes the clock for the date-picker and data-range-picker demos, on both
 * pages. The calendar marks "today" from `new Date()`, so two loads on
 * different days draw different pixels. Here `new Date()` and `Date.now()`
 * start at FIXED_BASE (2026-12-15, local noon) and run from there by the time
 * since the module loaded; `new Date(...)` with arguments is untouched, and
 * `instanceof Date` still holds, and a subclass (`TZDate`) that calls `super()`
 * with no arguments gets its own instance, at the fixed time. Import this
 * module FIRST in the demo. The
 * Effect twin is `effect-app/src/gallery/date-picker-clock.ts`; keep the two
 * the same.
 */
const RealDate = Date
const FIXED_BASE = new RealDate(2026, 11, 15, 12, 0, 0).getTime()

if (typeof window !== "undefined") {
  const t0 = performance.now()
  const now = () => FIXED_BASE + (performance.now() - t0)
  globalThis.Date = new Proxy(RealDate, {
    construct: (target, args, newTarget) =>
      Reflect.construct(target, args.length === 0 ? [now()] : args, newTarget === undefined ? target : newTarget),
    get: (target, prop) => (prop === "now" ? now : Reflect.get(target, prop, target))
  })
}

export {}
