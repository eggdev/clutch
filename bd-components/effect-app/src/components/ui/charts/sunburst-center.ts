import type { AnyH } from "./chart-context"
import { ringOptions } from "./sunburst"
import { type SunburstChild, type SunburstCtx, sunburstCssVars } from "./sunburst-context"

export interface SunburstCenterProps {
  className?: string | undefined
}

export function SunburstCenter(options: SunburstCenterProps = {}): SunburstChild {
  return { kind: "SunburstCenter", layer: "svg", render: (h, ctx: SunburstCtx) => sunburstCenter(h, ctx, options) }
}

function sunburstCenter(h: AnyH, ctx: SunburstCtx, options: SunburstCenterProps) {
  const { focus, prevFocus, maxDepth, radius, zoomT, getColor } = ctx

  const { centerR } = ringOptions(focus.depth, maxDepth, radius)
  const liveCenterR = centerR * zoomT + ringOptions(prevFocus.depth, maxDepth, radius).centerR * (1 - zoomT)

  if (liveCenterR <= 1) return null

  const centerColor = focus.depth === 0 ? sunburstCssVars.background : getColor(focus.categoryIndex)

  let circle = h
    .el("circle")
    .key("center")
    .attrs({
      ...(options.className ? { class: options.className } : {}),
      cx: "0",
      cy: "0",
      fill: centerColor,
      r: String(Math.max(liveCenterR - 2, 0)),
      stroke: sunburstCssVars.ring,
      style: `cursor: ${focus.parentId ? "pointer" : "default"};`,
      "stroke-width": "1"
    })
  if (focus.parentId) circle = circle.on("click", ctx.msg.ZoomTo({ id: focus.parentId }) as never)
  return circle
}

export default SunburstCenter
