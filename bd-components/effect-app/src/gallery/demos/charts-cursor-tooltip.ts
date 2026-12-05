import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { CursorTooltipBox } from "@/components/ui/charts/tooltip/cursor-tooltip-box"

const cells = [
  { name: "North", visits: 1240 },
  { name: "South", visits: 860 },
  { name: "East", visits: 1530 },
  { name: "West", visits: 470 }
]

const Message = UiSchema.TaggedEnum({ Entered: { index: Schema.Number }, Left: {} })

// The content stays on the last hovered cell while the panel fades out, as the
// original's `AnimatePresence` holds its last element.
export default Html.component({
  name: "ChartsCursorTooltipDemo",
  model: Schema.Struct({ index: Schema.Number, visible: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ index: 0, visible: false }),
  update: {
    Entered: ($, { index }) => $.evolve({ index, visible: true }),
    Left: ($) => $.evolve({ visible: false })
  },
  view: (h, model) => {
    const cell = cells[model.index]!
    return h.div.class("relative h-64 w-[640px] rounded-md border border-border").children(
      h.div.class("grid h-full grid-cols-4").children(
        cells.map((c, i) =>
          h.div
            .class("flex items-center justify-center border-border border-r text-sm last:border-r-0")
            .key(c.name)
            .on("pointerenter", Message.Entered({ index: i }))
            .on("pointerleave", Message.Left())
            .children(c.name)
        )
      ),
      CursorTooltipBox(h, {
        key: "cursor-tooltip-panel",
        visible: model.visible,
        children: h.div
          .class("flex flex-col gap-0.5")
          .children(h.div.class("font-medium text-sm").children(cell.name), h.div.class("text-muted-foreground text-xs").children(`${cell.visits} visits`))
      })
    )
  }
})
