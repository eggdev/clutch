/**
 * Fixes both clocks the liveline engine reads, on both pages, so a frame is the
 * same pixels on every load. `Date.now()` stays at FIXED_BASE. `performance.now()`
 * (the animation clock: the loading wave, the dot pulse, every lerp's `dt`)
 * becomes a frame clock: BASE plus FRAME_MS for every animation frame, up to a
 * limit. The limit is SETTLE_FRAMES at load and moves FRAMES_PER_CLICK frames
 * past the current frame on every click, so a chart gets time to run its
 * transition and then holds still: two pages that settled show the same frame.
 * Import this module FIRST in the demo. The twin is
 * `effect-app/src/gallery/liveline-states-clock.ts`; keep the two the same.
 */
export const FIXED_BASE = 1767268800000 // 2026-01-01T12:00:00Z
const PERF_BASE = 100000
const FRAME_MS = 1000 / 60
const SETTLE_FRAMES = 90
const FRAMES_PER_CLICK = 150

if (typeof window !== "undefined") {
  let frames = 0
  let limit = SETTLE_FRAMES
  Date.now = () => FIXED_BASE
  performance.now = () => PERF_BASE + Math.min(frames, limit) * FRAME_MS
  // Registered before the chart's own frame loop, so every callback of a frame sees the same time.
  const tick = () => {
    frames += 1
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  document.addEventListener("click", () => {
    limit = frames + FRAMES_PER_CLICK
  }, { capture: true })
}
