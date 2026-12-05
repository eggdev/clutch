import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import { Grid } from "@/components/ui/charts/grid"
import { PatternArea } from "@/components/ui/charts/pattern-area"
import { PatternLinesDef } from "@/components/ui/charts/visx-pattern"
import { PatternCircles, PatternHexagons, PatternLines, PatternWaves } from "@/components/ui/charts/visx-pattern"
import { PatternPath } from "@/components/ui/charts/patterns"
import { XAxis } from "@/components/ui/charts/x-axis"
import { stateless } from "../demo"

const data = Array.from({ length: 16 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(500 + Math.sin(i * 0.7) * 160 + i * 12)
}))

const stroke = "var(--chart-line-primary, var(--chart-1))"

export default stateless("ChartsPatternsDemo", (h) => {
  const swatch = (label: string, pattern: unknown, id: string) =>
    h.div.class("flex flex-col items-center gap-1").key(id).children(
      h.el("svg").attrs({ width: "160", height: "100", class: "rounded-md border border-border" }).children(
        pattern as never,
        h.rect.attrs({ x: "0", y: "0", width: "160", height: "100", fill: `url(#${id})` })
      ),
      h.span.class("text-xs").children(label)
    )
  return h.div.class("flex flex-col gap-6").children(
    h.div.class("flex flex-wrap gap-4").children(
      swatch("Lines", PatternLines(h, { id: "p-lines", width: 8, height: 8, stroke, strokeWidth: 1, orientation: ["diagonal"] }), "p-lines"),
      swatch("Circles", PatternCircles(h, { id: "p-circles", width: 10, height: 10, radius: 2, fill: stroke }), "p-circles"),
      swatch("Waves", PatternWaves(h, { id: "p-waves", width: 12, height: 12, stroke, strokeWidth: 1 }), "p-waves"),
      swatch("Hexagons", PatternHexagons(h, { id: "p-hex", height: 10, size: 3, stroke, strokeWidth: 1 }), "p-hex"),
      swatch(
        "Path",
        PatternPath(h, { id: "p-path", width: 10, height: 10, path: "M 0 0 L 10 10 M 10 0 L 0 10", stroke, strokeWidth: 1 }),
        "p-path"
      )
    ),
    (AreaChart(h, {
      key: "charts-patterns-area",
      data,
      children: [
        PatternLinesDef({ id: "area-lines", width: 8, height: 8, stroke, strokeWidth: 1, orientation: ["diagonal"] }),
        Grid({ horizontal: true }),
        PatternArea({ dataKey: "value", fill: "url(#area-lines)" }),
        Area({ dataKey: "value", fillOpacity: 0 }),
        XAxis()
      ]
    }) as never)
  )
})
