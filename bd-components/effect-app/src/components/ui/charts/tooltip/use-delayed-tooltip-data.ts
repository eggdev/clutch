/**
 * Default grace period (ms) before a tooltip hides after hover ends. Bridges
 * gaps between adjacent targets (heatmap cells, choropleth features) so the
 * panel springs to the next target instead of fading out and back in.
 */
export const TOOLTIP_HIDE_DELAY_MS = 120

/** State of `useDelayedTooltipData`: what is shown, and the input last seen. */
export interface DelayedTooltipState<T> {
  display: T | null
  previous: T | null
}

export const initialDelayedTooltip = <T>(): DelayedTooltipState<T> => ({ display: null, previous: null })

/**
 * The part that React runs during render: apply an input change at once when
 * a tooltip is already showing (or `showDelay` is 0), or when hiding with no
 * delay. Returns the same state when nothing changed.
 */
export function adjustDelayedTooltip<T>(
  state: DelayedTooltipState<T>,
  tooltipData: T | null,
  showDelay = 0,
  hideDelay = TOOLTIP_HIDE_DELAY_MS
): DelayedTooltipState<T> {
  if (state.previous === tooltipData) return state
  const isShowing = state.display !== null
  let display = state.display
  if (tooltipData) {
    if (isShowing || showDelay === 0) display = tooltipData
  } else if (hideDelay === 0) {
    display = null
  }
  return { display, previous: tooltipData }
}

/**
 * The timer that React's effect starts after each render: show the new data
 * after `showDelay`, or hide after `hideDelay`. `null` when nothing is pending.
 * When the timer fires the owner sets `display` to `apply`'s result
 * (`tooltipData` for `"show"`, `null` for `"hide"`).
 */
export function delayedTooltipTimer<T>(
  state: DelayedTooltipState<T>,
  tooltipData: T | null,
  showDelay = 0,
  hideDelay = TOOLTIP_HIDE_DELAY_MS
): { kind: "show" | "hide"; ms: number } | null {
  if (tooltipData) {
    if (state.display === tooltipData) return null
    return { kind: "show", ms: showDelay }
  }
  if (state.display === null) return null
  return { kind: "hide", ms: hideDelay }
}
