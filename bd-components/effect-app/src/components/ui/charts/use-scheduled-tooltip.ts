/**
 * Dedupe key for a tooltip (`useScheduledTooltip`). The React hook commits the
 * latest tooltip once per animation frame and skips repeats of the same key;
 * here the pointer mount coalesces to one message per frame
 * (`time-series-chart-shell.ts`) and the chart's `update` skips a repeated key.
 */
export function tooltipDedupeKey<T>(tooltip: T): string {
  if (
    typeof tooltip === "object" &&
    tooltip !== null &&
    "index" in tooltip &&
    typeof (tooltip as { index: unknown }).index === "number"
  ) {
    const { index, x, activeDataKey } = tooltip as { index: number; x?: number; activeDataKey?: string }
    const suffix = activeDataKey === undefined ? "" : `:${activeDataKey}`
    if (typeof x === "number") return `${index}:${Math.round(x)}${suffix}`
    return `${index}${suffix}`
  }
  return JSON.stringify(tooltip)
}
