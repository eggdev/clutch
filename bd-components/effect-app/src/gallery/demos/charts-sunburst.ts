import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { SunburstBreadcrumb } from "@/components/ui/charts/sunburst-breadcrumb"
import { SunburstCenter } from "@/components/ui/charts/sunburst-center"
import { SunburstChart } from "@/components/ui/charts/sunburst-chart"
import { SunburstHint } from "@/components/ui/charts/sunburst-hint"
import { SunburstLabels } from "@/components/ui/charts/sunburst-labels"
import { SunburstSegment } from "@/components/ui/charts/sunburst-segment"
import { buildArcs } from "@/components/ui/charts/sunburst"
import type { SunburstNode } from "@/components/ui/charts/sunburst-data"

const datasets: Record<string, SunburstNode> = {
  base: {
    name: "Revenue",
    children: [
      {
        name: "Products",
        children: [
          { name: "Hardware", children: [{ name: "Phones", value: 40 }, { name: "Laptops", value: 30 }] },
          { name: "Software", children: [{ name: "Apps", value: 25 }, { name: "Cloud", value: 35 }] }
        ]
      },
      { name: "Services", children: [{ name: "Support", value: 28 }, { name: "Training", value: 17 }] },
      { name: "Licensing", children: [{ name: "Patents", value: 18 }, { name: "Brand", value: 12 }] }
    ]
  },
  shuffle: {
    name: "Revenue",
    children: [
      {
        name: "Products",
        children: [
          { name: "Hardware", children: [{ name: "Phones", value: 20 }, { name: "Laptops", value: 45 }] },
          { name: "Software", children: [{ name: "Apps", value: 15 }, { name: "Cloud", value: 55 }] }
        ]
      },
      { name: "Services", children: [{ name: "Support", value: 10 }, { name: "Training", value: 32 }] },
      { name: "Licensing", children: [{ name: "Patents", value: 30 }, { name: "Brand", value: 8 }] }
    ]
  }
}

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) },
  Focused: { id: Schema.String }
})

export default Html.component({
  name: "ChartsSunburstDemo",
  model: Schema.Struct({ key: Schema.String, focusId: Schema.String, hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "base", focusId: "Revenue", hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Focused: ($, { id }) => $.evolve({ focusId: id })
  },
  view: (h, model) => {
    const data = datasets[model.key] as SunburstNode
    const { arcs } = buildArcs(data)
    return h.div.class("flex flex-col gap-6").children(
      h.div.class("flex gap-2").children(
        (["base", "shuffle"] as const).map((id) =>
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .key(id)
            .attr("type", "button")
            .on("click", Message.Selected({ key: id }))
            .children(id === "base" ? "Base" : "Shuffle")
        )
      ),
      h.div.class("flex items-start gap-10").children(
        SunburstChart(h, {
          key: "charts-sunburst-large",
          data,
          focusId: model.focusId,
          hoveredIndex: model.hovered,
          onFocusChange: (id) => Message.Focused({ id }),
          onHoverChange: (index) => Message.Hovered({ index }),
          size: 420,
          children: [
            SunburstBreadcrumb({
              children: (h, { items, zoomTo }) =>
                h.ol.class("flex items-center gap-1 text-sm").children(
                  items.map((item, i) =>
                    h.li.key(item.id).class("flex items-center gap-1").children(
                      i > 0 ? h.span.class("text-muted-foreground").children("/") : null,
                      h.button
                        .class(item.isCurrent ? "font-medium" : "text-muted-foreground underline")
                        .attr("disabled", item.isCurrent ? "" : undefined)
                        .attr("type", "button")
                        .on("click", zoomTo(item.id) as never)
                        .children(item.label)
                    )
                  )
                )
            }),
            ...arcs.map((arc) => SunburstSegment({ index: arc.arcIndex })),
            SunburstLabels(),
            SunburstCenter(),
            SunburstHint()
          ]
        }),
        SunburstChart(h, {
          key: "charts-sunburst-small",
          data,
          size: 240,
          children: [
            ...arcs.map((arc) => SunburstSegment({ index: arc.arcIndex })),
            SunburstCenter(),
            SunburstHint({ children: (_h, { hoveredArc }) => (hoveredArc ? hoveredArc.name : "Hover a segment") })
          ]
        })
      )
    )
  }
})
