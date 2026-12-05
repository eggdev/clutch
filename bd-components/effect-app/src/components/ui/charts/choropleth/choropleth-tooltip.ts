import { intFmt } from "../chart-formatters"
import { CursorTooltipBox } from "../tooltip/cursor-tooltip-box"
import { TooltipContent, type TooltipRow } from "../tooltip/tooltip-content"
import { TOOLTIP_HIDE_DELAY_MS } from "../tooltip/use-delayed-tooltip-data"
import type { ChoroplethChild, ChoroplethFeature } from "./choropleth-context"

export interface ChoroplethTooltipProps {
  /** Custom content renderer for feature tooltips (an HTML builder). */
  content?: ((props: { feature: ChoroplethFeature; index: number }) => unknown) | undefined
  /** Value formatter function */
  formatValue?: ((value: number) => string) | undefined
  /** Get the display name for a feature. Default: uses feature.properties.name */
  getFeatureName?: ((feature: ChoroplethFeature, index: number) => string) | undefined
  /** Get the value for a feature (for display in tooltip) */
  getFeatureValue?: ((feature: ChoroplethFeature, index: number) => number | undefined) | undefined
  /** Label for the value row. Default: "Value" */
  valueLabel?: string | undefined
  /** Custom class name */
  className?: string | undefined
  /** Inline styles for the tooltip panel (background, blur, etc.). */
  panelStyle?: Record<string, string> | undefined
  /**
   * Tooltip panel background color (CSS variable or color value).
   * Default: `var(--chart-tooltip-background, var(--popover))`.
   */
  backgroundColor?: string | undefined
  /** Fade the panel out when hover ends. Default: true */
  exit?: boolean | undefined
  /**
   * Grace period before hiding when the pointer leaves a feature (ms).
   * Bridges border gaps so the panel springs to the next feature instead of
   * fading out and back in. Default: `120`.
   */
  hideDelay?: number | undefined
}

/**
 * `ChoroplethTooltip({ getFeatureValue?, valueLabel?, content?, ... })`: the
 * panel that follows the cursor over the hovered feature. The chart delays the
 * hover data by `hideDelay` (`useDelayedTooltipData` with no show delay) and
 * hands this child the result.
 */
export function ChoroplethTooltip({
  content,
  formatValue = intFmt,
  getFeatureName,
  getFeatureValue,
  valueLabel = "Value",
  className = "",
  panelStyle,
  backgroundColor,
  exit = true,
  hideDelay = TOOLTIP_HIDE_DELAY_MS
}: ChoroplethTooltipProps = {}): ChoroplethChild {
  return {
    kind: "ChoroplethTooltip",
    tooltip: { hideDelay },
    overlay: (h, ctx) => {
      const visibleData = ctx.tooltipDisplay
      // While the panel fades out it keeps the content it last showed (React's
      // exit animation holds the element it last rendered).
      const data = visibleData ?? ctx.tooltipLast
      const feature = data ? ctx.features[data.featureIndex] : undefined

      let body: unknown = null
      if (data && feature) {
        const index = data.featureIndex
        if (content) {
          body = content({ feature, index })
        } else {
          const featureName = getFeatureName ? getFeatureName(feature, index) : (feature.properties?.name ?? `Feature ${index}`)
          const value = getFeatureValue?.(feature, index)
          const rows: TooltipRow[] =
            value === undefined ? [] : [{ color: "var(--chart-1)", label: valueLabel, value: formatValue(value) }]
          body = TooltipContent(h, { rows, title: featureName })
        }
      }

      // Always mounted so the panel can fade out; `visible` drives presence.
      return CursorTooltipBox(h, {
        key: `${ctx.id}-tooltip`,
        backgroundColor,
        className,
        exit,
        panelStyle,
        visible: Boolean(visibleData && feature),
        children: body
      })
    }
  }
}

ChoroplethTooltip.displayName = "ChoroplethTooltip"

export default ChoroplethTooltip
