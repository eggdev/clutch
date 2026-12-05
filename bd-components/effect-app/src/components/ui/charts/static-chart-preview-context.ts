/**
 * `StaticChartPreviewProvider` / `useStaticChartPreview`: disables the
 * cartesian reveal clip-path for static docs previews.
 *
 * React reads a context. Here the flag is module state set while the provider's
 * `build` function runs: a chart factory (`LineChart(h, ...)`) called inside it
 * sees `true` when it builds its spec, so the chart skips its enter reveal.
 *
 * ```ts
 * StaticChartPreviewProvider(() => LineChart(h, { key: "preview", data, children: [...] }))
 * ```
 */
let depth = 0

/** Whether the chart being built is inside a `StaticChartPreviewProvider`. */
export const useStaticChartPreview = (): boolean => depth > 0

/** Runs `build` with static preview on and returns what it built. */
export function StaticChartPreviewProvider<T>(build: () => T): T {
  depth += 1
  try {
    return build()
  } finally {
    depth -= 1
  }
}
