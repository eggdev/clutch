/**
 * Fixes `Math.random` for demos whose motion draws from it (the heatmap's
 * loading shimmer picks a random opacity and duration per cell), on both
 * pages. Import this module in the demo. With a constant, every cell's pulse
 * converges to the same value after the first cycle, so two loads at the same
 * moment agree. The twin is `next-app/gallery-demos/fixed-random.ts`; keep the
 * two the same.
 */
if (typeof window !== "undefined") {
  Math.random = () => 0.5
}
