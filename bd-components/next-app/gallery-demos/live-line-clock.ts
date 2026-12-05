/**
 * Fixes the clock for the live-line demo, on both pages. The chart reads
 * `Date.now()` every animation frame to place its right edge, so two loads a
 * moment apart would draw a line in different places. Here `Date.now()` is
 * FIXED_BASE plus one second per `setClockTicks(n)` step, and moves only when the
 * demo steps it. Import this module FIRST in the demo. The twin is
 * `next-app/gallery-demos/live-line-clock.ts` (or the effect-app one); keep
 * the two the same.
 */
export const FIXED_BASE = 1767268800000 // 2026-01-01T12:00:00Z

let ticks = 0

export const setClockTicks = (n: number) => {
  ticks = n
}

if (typeof window !== "undefined") {
  Date.now = () => FIXED_BASE + ticks * 1000
}
