import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Label, Pie, PieChart, renderElement, Sector } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Select } from "./select.ts"

const desktopData = [
  { month: "january", desktop: 186, fill: "var(--color-january)" },
  { month: "february", desktop: 305, fill: "var(--color-february)" },
  { month: "march", desktop: 237, fill: "var(--color-march)" },
  { month: "april", desktop: 173, fill: "var(--color-april)" },
  { month: "may", desktop: 209, fill: "var(--color-may)" }
]

const chartConfig = {
  visitors: {
    label: "Visitors"
  },
  desktop: {
    label: "Desktop"
  },
  mobile: {
    label: "Mobile"
  },
  january: {
    label: "January",
    color: "var(--chart-1)"
  },
  february: {
    label: "February",
    color: "var(--chart-2)"
  },
  march: {
    label: "March",
    color: "var(--chart-3)"
  },
  april: {
    label: "April",
    color: "var(--chart-4)"
  },
  may: {
    label: "May",
    color: "var(--chart-5)"
  }
}

const id = "pie-interactive"
const months = desktopData.map((item) => item.month)

// The `ChartStyle` of the original: the `--color-*` variables for the card, so the select items can use them.
const chartStyle = Object.entries(chartConfig)
  .flatMap(([key, value]) => (("color" in value && value.color) ? [`[data-chart="${id}"]{--color-${key}:${value.color};}`] : []))
  .join("")

const Message = UiSchema.TaggedEnum({ SetActiveMonth: { value: Schema.String } })

const monthItems = months.flatMap((key) => {
  const config = chartConfig[key as keyof typeof chartConfig]
  return config ? [{ value: key, label: config.label }] : []
})

export const ChartPieInteractive = Html.component({
  name: "ChartPieInteractive",
  model: Schema.Struct({ activeMonth: Schema.String }),
  message: Message
}).make({
  init: () => ({ activeMonth: desktopData[0]!.month }),
  update: {
    SetActiveMonth: ($, { value }) => $.evolve({ activeMonth: value })
  },
  view: (h, model) => {
    const activeIndex = desktopData.findIndex((item) => item.month === model.activeMonth)
    return Card(h, { className: "flex flex-col" })
      .attr("data-chart", id)
      .children(
        h.el("style").children(chartStyle),
        CardHeader(h, { className: "flex-row items-start space-y-0 pb-0" }).children(
          h.div.attr("class", "grid gap-1").children(
            CardTitle(h).children("Pie Chart - Interactive"),
            CardDescription(h).children("January - June 2024")
          ),
          Select(h, {
            key: "month",
            value: model.activeMonth,
            onValueChange: (value) => (value ? Message.SetActiveMonth({ value }) : undefined),
            placeholder: "Select month",
            items: monthItems,
            align: "end",
            view: (s) => [
              s.trigger(
                { className: "ml-auto h-7 w-[8.125rem] rounded-lg pl-2.5", attrs: { "aria-label": "Select a value" } },
                // Radix renders the selected item's own children in the trigger.
                s.value().children(
                  h.div.attr("class", "flex items-center gap-2 text-xs").children(
                    h.span.attr("class", "flex h-3 w-3 shrink-0 rounded-xs").style({ backgroundColor: `var(--color-${model.activeMonth})` }),
                    monthItems.find((item) => item.value === model.activeMonth)?.label ?? model.activeMonth
                  )
                )
              ),
              s.content(
                { className: "rounded-xl" },
                ...monthItems.map((item) =>
                  s.item(
                    { value: item.value, className: "rounded-lg [&_span]:flex" },
                    h.div.attr("class", "flex items-center gap-2 text-xs").children(
                      h.span.attr("class", "flex h-3 w-3 shrink-0 rounded-xs").style({ backgroundColor: `var(--color-${item.value})` }),
                      item.label
                    )
                  )
                )
              )
            ]
          })
        ),
        CardContent(h, { className: "flex flex-1 justify-center pb-0" }).children(
          ChartContainer(h, {
            key: id,
            id,
            config: chartConfig,
            className: "mx-auto aspect-square w-full max-w-[18.75rem]",
            chart: PieChart({}, [
              ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true }) }),
              Pie(
                {
                  data: desktopData,
                  dataKey: "desktop",
                  nameKey: "month",
                  innerRadius: 60,
                  strokeWidth: 5,
                  activeIndex,
                  activeShape: ({ outerRadius = 0, h: hh, ...props }: any) =>
                    hh.g.children(
                      renderElement(hh, Sector({ ...props, outerRadius: outerRadius + 10 })),
                      renderElement(hh, Sector({ ...props, outerRadius: outerRadius + 25, innerRadius: outerRadius + 12 }))
                    )
                },
                [
                  Label({
                    content: ({ viewBox, h: hh }: any) => {
                      if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                        return hh.svgText
                          .attrs({ x: String(viewBox.cx), y: String(viewBox.cy), "text-anchor": "middle", "dominant-baseline": "middle" })
                          .children(
                            hh.tspan
                              .attrs({ x: String(viewBox.cx), y: String(viewBox.cy), class: "fill-foreground text-3xl font-bold" })
                              .children(desktopData[activeIndex]!.desktop.toLocaleString()),
                            hh.tspan
                              .attrs({ x: String(viewBox.cx), y: String((viewBox.cy || 0) + 24), class: "fill-muted-foreground" })
                              .children("Visitors")
                          )
                      }
                    }
                  })
                ]
              )
            ])
          })
        )
      )
  }
})
