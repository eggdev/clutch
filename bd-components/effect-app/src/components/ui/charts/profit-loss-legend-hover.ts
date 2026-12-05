/**
 * `ProfitLossLegendHoverProvider` / `useProfitLossLegendHover`: the hovered
 * profit / loss legend item, read by `ProfitLossLine` to dim the other sign.
 *
 * React publishes it through a context. Here the provider is the same state
 * component as `ChartLegendHoverProvider` (hand `hover` to
 * `ProfitLossLegend(h, { hover })`), and while its `view` runs it publishes the
 * hovered index as module state, like `BarDepthProvider`: a `ProfitLossLine`
 * factory called inside `view` picks it up, with no `hoveredIndex` option.
 * Like the original provider it is controlled when `hoveredIndex` is passed.
 *
 * ```ts
 * ProfitLossLegendHoverProvider(h, {
 *   key: "pnl",
 *   view: (hover) =>
 *     h.div.children(
 *       LineChart(h, { key: "pnl-chart", data, children: [ProfitLossLine({ dataKey: "pnl" })] }),
 *       ProfitLossLegend(h, { key: "pnl-legend", hover })
 *     )
 * })
 * ```
 */
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { type ChartLegendHover, ChartLegendHoverProvider, type ChartLegendHoverProviderOptions } from "./chart-legend-hover"

export type ProfitLossLegendHover = ChartLegendHover
export type ProfitLossLegendHoverProviderOptions<M, C> = ChartLegendHoverProviderOptions<M, C>

/** Hover indexes of the providers whose `view` is running (innermost last). */
const published: Array<number | null> = []

/** `useProfitLossLegendHover`: the hovered legend item of the enclosing provider, or `null` outside one. */
export const useProfitLossLegendHover = (): { hoveredIndex: number | null } => ({
  hoveredIndex: published.length === 0 ? null : (published[published.length - 1] ?? null)
})

/** `ProfitLossLegendHoverProvider`: holds the hovered index for its `view` and publishes it to `ProfitLossLine`. */
export const ProfitLossLegendHoverProvider = <M, C extends View.Content<M, any>>(
  h: Html.H<M>,
  options: ChartLegendHoverProviderOptions<M, C>
) =>
  ChartLegendHoverProvider(h, {
    ...options,
    view: (hover) => {
      published.push(hover.hoveredIndex)
      try {
        return options.view(hover)
      } finally {
        published.pop()
      }
    }
  })
