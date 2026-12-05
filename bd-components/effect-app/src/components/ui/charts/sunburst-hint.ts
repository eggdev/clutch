import type { AnyH } from "./chart-context"
import type { ArcDatum, Focus } from "./sunburst"
import type { SunburstChild, SunburstCtx } from "./sunburst-context"

export interface SunburstHintContext {
  hintText: string
  hoveredArc: ArcDatum | null
  focus: Focus
}

export interface SunburstHintProps {
  className?: string | undefined
  /** The hint's content: a string/builder, or a function of the hint's context. Default: the hint text. */
  children?: string | number | object | null | ((h: AnyH, context: SunburstHintContext) => unknown)
}

export function SunburstHint(options: SunburstHintProps = {}): SunburstChild {
  return { kind: "SunburstHint", layer: "bottom", render: (h, ctx: SunburstCtx) => sunburstHint(h, ctx, options) }
}

function sunburstHint(h: AnyH, ctx: SunburstCtx, options: SunburstHintProps) {
  const { focus, hoveredArc } = ctx

  const hintText = (() => {
    if (hoveredArc) return hoveredArc.trail.join("  ›  ")
    if (focus.depth === 0) return "Click a segment to zoom in · hover to inspect"
    return "Click the center to zoom out"
  })()

  const context: SunburstHintContext = { hintText, hoveredArc, focus }
  const children = options.children

  let content: unknown
  if (typeof children === "function") content = (children as (h: AnyH, c: SunburstHintContext) => unknown)(h, context)
  else if (children === undefined || children === null) content = hintText
  else content = children

  return h.div
    .key("hint")
    .attrs({
      "aria-live": "polite",
      class: options.className ?? "mt-3 min-h-5 text-center text-muted-foreground text-sm"
    })
    .style({ minHeight: "20px" })
    .children(content as never)
}

export default SunburstHint
