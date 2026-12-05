import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Transition } from "@/lib/motion"
import { DEFAULT_CHART_ENTER_TRANSITION } from "./animation"
import type { AnyH } from "./chart-context"
import { anchor } from "./radial-motion"
import { applyHoverGrow, geomCentroidAngle, geomCentroidRadius, transitionGeometry } from "./sunburst"
import { type SunburstChild, type SunburstCtx, sunburstCssVars } from "./sunburst-context"
import { animateMountProgress } from "./use-mount-progress"

export interface SunburstLabelsProps {
  fontSize?: number | undefined
  fill?: string | undefined
  stroke?: string | undefined
  strokeWidth?: number | undefined
  className?: string | undefined
}

interface LabelsSpec {
  readonly delay: number
  readonly transition: Transition | null
  readonly replay: string
  readonly skip: boolean
}

/**
 * Fades the labels in after the segments (`useMountProgress` over the labels'
 * opacity). As in React, the opacity lives on each `text` (the group has no
 * style): the mount writes the current value to every text, and a
 * `MutationObserver` gives a text that appears mid-fade the same value.
 */
const LabelsMount = Mount.make(
  "SunburstLabels",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      let s = JSON.parse(spec) as LabelsSpec
      let current = s.skip ? 1 : 0
      const writeText = (el: Element) => {
        ;(el as SVGElement).style.opacity = String(current)
      }
      const setOpacity = (value: number) => {
        current = value
        for (const el of Array.from(node.children)) if (el.localName === "text") writeText(el)
      }
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const added of Array.from(record.addedNodes)) {
            if (added instanceof Element && added.localName === "text") writeText(added)
          }
        }
      })
      observer.observe(node, { childList: true })
      let complete = s.skip
      let replay = s.replay
      let stop: (() => void) | undefined
      const start = () => {
        stop?.()
        stop = animateMountProgress({
          enterTransition: s.transition ?? undefined,
          delaySeconds: s.delay,
          onUpdate: (p) => {
            if (complete) return
            if (p >= 1) {
              complete = true
              stop?.()
              stop = undefined
              setOpacity(1)
            } else setOpacity(p)
          }
        })
      }
      if (s.skip) setOpacity(1)
      else {
        setOpacity(0)
        start()
      }
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          stop?.()
          observer.disconnect()
        })
      )
      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          const previous = s
          s = JSON.parse(next) as LabelsSpec
          if (!complete && (s.replay !== replay || s.delay !== previous.delay)) {
            replay = s.replay
            start()
          }
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export function SunburstLabels(options: SunburstLabelsProps = {}): SunburstChild {
  return { kind: "SunburstLabels", layer: "svg", render: (h, ctx: SunburstCtx) => sunburstLabels(h, ctx, options) }
}

function sunburstLabels(h: AnyH, ctx: SunburstCtx, options: SunburstLabelsProps) {
  const {
    fontSize = 11,
    fill = sunburstCssVars.label,
    stroke = sunburstCssVars.background,
    strokeWidth = 2.5,
    className
  } = options
  const {
    arcs,
    focus,
    prevFocus,
    maxDepth,
    radius,
    zoomT,
    enterTiming,
    enterTransition,
    playKey,
    skipEnterAnimation,
    growAmountForArc,
    isRelated,
    maxExpandedThickness
  } = ctx

  const enterDuration =
    typeof enterTransition?.duration === "number"
      ? enterTransition.duration
      : (DEFAULT_CHART_ENTER_TRANSITION.duration as number)
  const labelsDelay = enterTiming.maxDelay + enterDuration * 0.85

  const spec: LabelsSpec = {
    delay: labelsDelay,
    transition: enterTransition ?? null,
    replay: `${playKey}-labels`,
    skip: skipEnterAnimation
  }
  const first = anchor(`${ctx.id}:labels:${spec.replay}`, () => skipEnterAnimation)

  const labelStyle = (() => {
    const parts = [`fill: ${fill}`, "font-family: inherit", `font-size: ${fontSize}px`, "font-weight: 600"]
    if (strokeWidth > 0) {
      parts.push("paint-order: stroke", `stroke: ${stroke}`, "stroke-linejoin: round", `stroke-width: ${strokeWidth}`)
    }
    parts.push(`opacity: ${first ? 1 : 0}`)
    return `${parts.join("; ")};`
  })()

  return h.g
    .key("labels")
    .attrs(className ? { class: className } : {})
    .onMount(LabelsMount({ spec: JSON.stringify(spec) }))
    .children(
      arcs.map((arc) => {
        const base = transitionGeometry(arc, prevFocus, focus, maxDepth, radius, zoomT)
        if (!base) return null
        const g = applyHoverGrow(base, arc.id, growAmountForArc, maxExpandedThickness)
        const angleSpan = g.a1 - g.a0
        const r = geomCentroidRadius(g)
        if (angleSpan * r < 26 || g.outerR - g.innerR < 16) return null
        if (!isRelated(arc)) return null

        const mid = geomCentroidAngle(g)
        const x = Math.sin(mid) * r
        const y = -Math.cos(mid) * r
        let deg = (mid * 180) / Math.PI - 90
        if (deg > 90) deg -= 180
        if (deg < -90) deg += 180

        return h
          .el("text")
          .key(`label-${arc.id}`)
          .attrs({
            "dominant-baseline": "middle",
            "pointer-events": "none",
            style: labelStyle,
            "text-anchor": "middle",
            transform: `rotate(${deg} ${x} ${y})`,
            x: String(x),
            y: String(y)
          })
          .children(arc.name)
      })
    )
}

export default SunburstLabels
