import { Button } from "@/components/ui/button"
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip"
import { stateless } from "../demo.ts"

const sides = ["top", "right", "bottom", "left"] as const
// The trigger's `data-state` shows as its border: Radix writes `instant-open` when focus (or a
// provider's skip window) opened the tooltip and `delayed-open` after the hover delay.
const stateClass = "data-[state=instant-open]:border-primary data-[state=delayed-open]:border-ring"
const label = (side: string) => `${side.slice(0, 1).toUpperCase()}${side.slice(1)}`

export default stateless("TooltipDemo", (h) =>
  TooltipProvider(h, {
    view: () =>
      h.div.class("flex flex-col gap-24 pl-32 pt-24").children(
        h.div.class("ml-40 flex gap-10").children(
          sides.map((side) =>
            Tooltip(h, {
              key: `tip-${side}`,
              side,
              view: (t) =>
                h.span.style({ display: "contents" }).children(
                  t.trigger(Button(h, { variant: "outline" })).children(label(side)),
                  t.content().children(h.p.children(`Add to library (${side})`))
                )
            })
          )
        ),
        h.div.class("ml-40 flex gap-10").children(
          Tooltip(h, {
            key: "tip-start",
            side: "bottom",
            align: "start",
            sideOffset: 12,
            view: (t) =>
              h.span.style({ display: "contents" }).children(
                t.trigger(Button(h, { variant: "outline" })).children("Align start"),
                t.content().children(h.p.children("Aligned to the start, 12px away"))
              )
          }),
          Tooltip(h, {
            key: "tip-end",
            side: "bottom",
            align: "end",
            view: (t) =>
              h.span.style({ display: "contents" }).children(
                t.trigger(Button(h, { variant: "outline" })).children("Align end"),
                t.content().children(h.p.children("Aligned to the end"))
              )
          })
        ),
        h.div.class("ml-40 flex gap-10").children(
          Tooltip(h, {
            key: "tip-slow",
            side: "bottom",
            view: (t) =>
              h.span.style({ display: "contents" }).children(
                t.trigger(Button(h, { variant: "outline", className: stateClass })).children("Slow exit"),
                t.content({ className: "duration-500" }).children(h.p.children("Fades out over 500ms"))
              )
          }),
          Tooltip(h, {
            key: "tip-state",
            side: "bottom",
            view: (t) =>
              h.span.style({ display: "contents" }).children(
                t.trigger(Button(h, { variant: "outline", className: stateClass })).children("State"),
                t.content().children(h.p.children("Trigger border shows the state"))
              )
          })
        )
      )
  })
)
