// CSS variable references for legend theming
export const legendCssVars = {
  background: "var(--legend, var(--card))",
  foreground: "var(--legend-foreground, var(--foreground))",
  muted: "var(--legend-muted, var(--muted))",
  mutedForeground: "var(--legend-muted-foreground, var(--muted-foreground))",
  track: "var(--legend-track, var(--muted))"
}

export interface LegendItemData {
  /** Display label */
  label: string
  /** Current value */
  value: number
  /** Maximum value (for progress/percentage calculation) */
  maxValue?: number
  /** Item color */
  color: string
}

/**
 * The React `LegendItemContext`: what `Legend` passes to each item's parts.
 * Here a `Legend` calls its `item` callback with this value and the parts
 * (`LegendItem`, `LegendMarker`, ...) take it as an argument.
 */
export interface LegendItemContextValue {
  item: LegendItemData
  index: number
  isHovered: boolean
  isFaded: boolean
  percentage: number
  /** Controlled legend: the owner's hover message for this item (`index`) or for leaving (`null`). */
  setHoveredIndex?: ((index: number | null) => unknown) | undefined
  /** Legend with its own state (or a `ChartLegendHoverProvider`): adds the hover handlers to an item's element. */
  bindHover?: ((builder: any, index: number) => any) | undefined
}
