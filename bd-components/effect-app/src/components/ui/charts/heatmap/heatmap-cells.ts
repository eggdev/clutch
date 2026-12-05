import { animate, type AnimationPlaybackControls } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { motionEl, type Transition } from "@/lib/motion"
import type { AnyH } from "../chart-context"
import { transitionWithDelay } from "../motion-utils"
import { svgMotionEl } from "../svg-motion"
import {
  computeHeatmapEnterFadeDelayMs,
  HEATMAP_DEFAULT_ENTER_EASE,
  HEATMAP_LOADING_BASE_CELL_OPACITY,
  HEATMAP_LOADING_CONCEAL_MS,
  heatmapLoadingCellParticipates,
  resolveHeatmapEnterFadeDurationSec
} from "./heatmap-animation"
import { heatmapLevelCellFillOpacity } from "./heatmap-colors"
import type { HeatmapChild, HeatmapCtx } from "./heatmap-context"
import {
  getHeatmapContributionLevel,
  isHeatmapGhostBin,
  isHeatmapHoverEffectEnabled,
  resolveHeatmapDisplayRange,
  resolveHeatmapHoverStyle,
  resolveHeatmapRowOpacity
} from "./heatmap-utils"

const HEATMAP_INACTIVE_OPACITY = 0.3
/** Smooth tween for inactive opacity + scale on hover. */
const HEATMAP_INACTIVE_TRANSITION = {
  duration: 0.22,
  ease: [0.4, 0, 0.2, 1] as const
}
const HEATMAP_CONCEAL_TRANSITION = {
  duration: HEATMAP_LOADING_CONCEAL_MS / 1000,
  ease: HEATMAP_DEFAULT_ENTER_EASE
}
const INSTANT = { duration: 0 } as const

function computeHeatmapCellFaded(
  isCellHovering: boolean,
  isLevelHovering: boolean,
  hoveredCell: { column: number; row: number } | null,
  hoveredLegendLevel: number | null,
  cell: { column: number; row: number },
  count: number
): { isHighlighted: boolean; isDimmed: boolean } {
  if (isCellHovering && hoveredCell) {
    const isHighlighted = hoveredCell.column === cell.column && hoveredCell.row === cell.row
    return { isHighlighted, isDimmed: !isHighlighted }
  }
  if (isLevelHovering && hoveredLegendLevel !== null) {
    const isHighlighted = getHeatmapContributionLevel(count) === hoveredLegendLevel
    return { isHighlighted, isDimmed: !isHighlighted }
  }
  return { isHighlighted: false, isDimmed: false }
}

/**
 * The loading shimmer of one cell: its overlay rect loops to a random opacity
 * (`Math.random`) over a random duration, then rests a random while. It
 * restarts at 0 whenever the cell starts pulsing, and the element is back at 0
 * when the pulse stops (what the cell shows next is a static value the view
 * emits, which is 0 whenever a pulse ends).
 */
const ShimmerPulseMount = Mount.make(
  "HeatmapShimmerPulse",
  { args: { max: Schema.Number } },
  (node: Element, { max }, changes) =>
    Effect.gen(function*() {
      let maxOpacity = max
      let cancelled = false
      let value = 0
      let current: AnimationPlaybackControls | undefined
      let timer: ReturnType<typeof setTimeout> | undefined
      node.setAttribute("opacity", "0")

      const pulse = async () => {
        while (!cancelled) {
          const target = Math.random() * maxOpacity
          const duration = 0.35 + Math.random() * 0.85
          current = animate(value, target, {
            duration,
            ease: [0.45, 0, 0.55, 1],
            onUpdate: (v: number) => {
              value = v
              node.setAttribute("opacity", String(v))
            }
          } as never)
          try {
            await current
          } catch {
            break
          }
          if (cancelled) break
          await new Promise<void>((resolve) => {
            timer = setTimeout(resolve, 80 + Math.random() * 420)
          })
        }
      }
      pulse().catch(() => undefined)

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          cancelled = true
          current?.stop()
          if (timer !== undefined) clearTimeout(timer)
          node.setAttribute("opacity", "0")
        })
      )
      yield* Stream.runForEach(changes, ({ max: next }) =>
        Effect.sync(() => {
          maxOpacity = next
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export interface HeatmapCellsProps {
  /** Corner radius for each cell. Default: 2 */
  cornerRadius?: number | undefined
  /** Override the default GitHub-style green color scale. */
  colorScale?: ((count: number | null | undefined) => string) | undefined
  /** Opacity for inactive cells while hovering. Default: 0.3 */
  inactiveOpacity?: number | undefined
  /** Scale for inactive cells while hovering. Default: 1 */
  inactiveScale?: number | undefined
  /** Scale for the highlighted cell while hovering. Default: 1 */
  activeScale?: number | undefined
  /** Per-row opacity multiplier (display row index). Default: 1 */
  rowOpacity?: number | readonly number[] | undefined
  /** Pointer hover + dimming. Default: true */
  interactive?: boolean | undefined
  /** Hide out-of-range bins (GitHub-style ghost cells). Default: true */
  hideGhostCells?: boolean | undefined
}

/** The grid of cells: one `<g>` per cell with a data rect and a loading-shimmer rect. */
export function HeatmapCells(props: HeatmapCellsProps = {}): HeatmapChild {
  return { kind: "HeatmapCells", render: (h, ctx) => renderCells(h, ctx, props) }
}

function renderCells(h: AnyH, ctx: HeatmapCtx, props: HeatmapCellsProps) {
  const {
    cornerRadius = 2,
    inactiveOpacity = HEATMAP_INACTIVE_OPACITY,
    inactiveScale = 1,
    activeScale = 1,
    rowOpacity,
    interactive = true,
    hideGhostCells = true
  } = props
  const {
    data,
    binWidth,
    binHeight,
    gap,
    margin,
    xScale,
    yScale,
    chartStatus,
    chartPhase,
    isLoaded,
    revealMode,
    revealEpoch,
    animationDuration,
    enterTransition,
    enterStaggerScale,
    animateCells,
    showLoadingCells,
    loadingCellMaxOpacity,
    loadingCellRandomness,
    levelStyles,
    fillScale,
    interaction
  } = ctx

  const cellsInteractive = interactive && chartStatus !== "loading"
  const { hoveredCell, hoveredLegendLevel } = interaction

  const inactiveEnabled = isHeatmapHoverEffectEnabled({ inactiveOpacity, inactiveScale, activeScale })
  const isCellHovering = cellsInteractive && hoveredCell !== null && inactiveEnabled
  const isLevelHovering = cellsInteractive && hoveredLegendLevel !== null && inactiveEnabled

  const displayRange = hideGhostCells ? resolveHeatmapDisplayRange(data) : null

  // The phase flags every cell derives its layers from.
  const isLoadingResting = chartStatus === "loading" && chartPhase === "loading"
  const isAwaitingLoadingConceal = chartStatus === "loading" && chartPhase === "ready"
  const isExitingToLoading = chartPhase === "exitingReady"
  const isRevealActive =
    chartPhase === "revealing" && !isLoaded && (revealMode === "fromLoading" || revealMode === "enter")
  const isReadyResting = chartStatus === "ready" && chartPhase === "ready" && isLoaded

  const fadeDurationSec = resolveHeatmapEnterFadeDurationSec(enterTransition, animationDuration)
  const emptyFill = fillScale(0)

  const cells: unknown[] = []
  for (let column = 0; column < data.length; column++) {
    const columnData = data[column]
    if (!columnData) continue
    const x = xScale(column)
    for (let row = 0; row < columnData.bins.length; row++) {
      const bin = columnData.bins[row]
      if (!bin) continue
      if (displayRange && isHeatmapGhostBin(bin, displayRange)) continue

      const cell = {
        column,
        row,
        x,
        y: yScale(row) + gap,
        width: binWidth - gap,
        height: binHeight - gap,
        opacity: 1
      }
      const hoverState = computeHeatmapCellFaded(
        isCellHovering,
        isLevelHovering,
        hoveredCell,
        hoveredLegendLevel,
        cell,
        bin.count
      )

      const levelStyle = levelStyles[getHeatmapContributionLevel(bin.count ?? 0)] ?? levelStyles[0]
      const targetFill = fillScale(bin.count)
      const patternFillOpacity = heatmapLevelCellFillOpacity(levelStyle)

      const participates = heatmapLoadingCellParticipates(column, row, loadingCellRandomness)
      const showShimmerPulse = animateCells && showLoadingCells && participates && isLoadingResting

      const readyHoverStyle = resolveHeatmapHoverStyle(hoverState.isHighlighted, hoverState.isDimmed, {
        inactiveOpacity,
        inactiveScale,
        activeScale
      })
      const rowOpacityMultiplier = resolveHeatmapRowOpacity(row, rowOpacity)
      const readyDataOpacity = readyHoverStyle.opacity
      const readyScale = isReadyResting ? readyHoverStyle.scale : 1
      const transformOrigin = `${cell.x + cell.width / 2}px ${cell.y + cell.height / 2}px`

      // The data layer's opacity (`syncHeatmapCellLayerOpacities`): a target and how to get there.
      let dataOpacity: number
      let dataTransition: Transition
      if (!animateCells) {
        dataOpacity = !isReadyResting && chartStatus === "loading" ? 0 : readyDataOpacity
        dataTransition = INSTANT
      } else if (isLoadingResting) {
        dataOpacity = 0
        dataTransition = INSTANT
      } else if (isRevealActive) {
        const delayMs = computeHeatmapEnterFadeDelayMs({
          column,
          row,
          revealEpoch,
          animationDurationMs: animationDuration,
          enterStaggerScale,
          fadeDurationSec
        })
        dataOpacity = readyDataOpacity
        dataTransition = transitionWithDelay(enterTransition, delayMs / 1000)
      } else if (isAwaitingLoadingConceal || isExitingToLoading) {
        dataOpacity = 0
        dataTransition = HEATMAP_CONCEAL_TRANSITION
      } else {
        dataOpacity = readyDataOpacity
        dataTransition = HEATMAP_INACTIVE_TRANSITION
      }

      // The shimmer layer: the pulse (a mount) while loading, else a static value.
      let shimmerOpacity = 0
      if (!animateCells) {
        if (!isReadyResting && chartStatus === "loading") {
          shimmerOpacity = participates && showLoadingCells ? 0 : HEATMAP_LOADING_BASE_CELL_OPACITY
        }
      } else if (isLoadingResting && !showShimmerPulse) {
        shimmerOpacity = HEATMAP_LOADING_BASE_CELL_OPACITY
      }

      const geometry = {
        class: "visx-heatmap-rect",
        height: String(cell.height),
        rx: String(cornerRadius),
        ry: String(cornerRadius),
        width: String(cell.width),
        x: String(cell.x),
        y: String(cell.y)
      }

      const dataRect = h.rect
        .attrs({
          ...geometry,
          fill: targetFill,
          "fill-opacity": String(cell.opacity * patternFillOpacity * rowOpacityMultiplier)
        })
        .style(cellsInteractive ? { cursor: "pointer" } : {})
        .key("data")
      const boundData = cellsInteractive
        ? interaction.cell(dataRect, {
            column,
            row,
            count: bin.count,
            date: bin.date,
            x: margin.left + cell.x + binWidth / 2,
            y: margin.top + cell.y + binHeight / 2
          })
        : dataRect

      const shimmerRect = h.rect
        .attrs({
          ...geometry,
          fill: emptyFill,
          "pointer-events": "none",
          opacity: String(showShimmerPulse ? 0 : shimmerOpacity)
        })
        .key("shimmer")

      cells.push(
        motionEl(h.g.key(`cell-${column}-${row}`).style({ transformOrigin }), {
          initial: { scale: 1 },
          animate: { scale: readyScale },
          transition: HEATMAP_INACTIVE_TRANSITION
        }).children(
          svgMotionEl(boundData, {
            initial: { opacity: 0 },
            animate: { opacity: dataOpacity },
            transition: dataTransition
          }),
          showShimmerPulse
            ? shimmerRect.onMount(ShimmerPulseMount({ max: loadingCellMaxOpacity }))
            : shimmerRect
        )
      )
    }
  }

  return h.g.attr("class", "visx-heatmap-rects").children(cells as never)
}

export default HeatmapCells
