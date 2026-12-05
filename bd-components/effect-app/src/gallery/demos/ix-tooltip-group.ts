import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Tooltip, TooltipGroup } from "@/components/ui/ix-tooltip-group"

const button =
  "h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"

const Message = UiSchema.TaggedEnum({
  WarmChanged: { warm: Schema.Boolean }
})

export default Html.component({
  name: "IxTooltipGroupDemo",
  model: Schema.Struct({ warm: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ warm: false }),
  update: {
    WarmChanged: ($, { warm }) => $.evolve({ warm })
  },
  view: (h, model) =>
    h.div.class("flex w-[520px] flex-col gap-10 pt-12").children(
      TooltipGroup(h, {
        key: "group",
        className: "flex gap-3",
        onWarmChange: (warm) => Message.WarmChanged({ warm }),
        children: (tip) => [
          tip({ key: "bold", label: "Bold", children: h.button.attr("type", "button").class(button).children("Bold") }),
          tip({
            key: "italic",
            label: "Italic text style",
            children: h.button.attr("type", "button").class(button).children("Italic")
          }),
          tip({
            key: "underline",
            label: "Underline",
            children: h.button.attr("type", "button").class(button).children("Underline")
          }),
          tip({
            key: "strike",
            label: "Strikethrough with a longer label",
            children: h.button.attr("type", "button").class(button).children("Strike")
          })
        ]
      }),
      h.p.class("text-sm text-muted-foreground").children(`warm ${model.warm}`),
      Tooltip(h, {
        key: "solo",
        label: "Below the trigger",
        side: "bottom",
        children: h.button.attr("type", "button").class(button).children("Solo")
      })
    )
})
