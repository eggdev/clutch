import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { CollapsibleBanner } from "@/components/ui/ix-collapsible-banner"

const Message = UiSchema.TaggedEnum({
  Restored: {},
  StateChanged: { state: Schema.Literals(["open", "folded", "dismissed"]) }
})

export default Html.component({
  name: "IxCollapsibleBannerDemo",
  model: Schema.Struct({ state: Schema.Literals(["open", "folded", "dismissed"]) }),
  message: Message
}).make({
  init: () => ({ state: "open" as const }),
  update: {
    Restored: ($) => $.evolve({ state: "open" }),
    StateChanged: ($, { state }) => $.evolve({ state })
  },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-4").children(
      h.div.class("flex items-center gap-2").children(
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.Restored())
          .children("Restore"),
        h.span.class("text-sm text-muted-foreground").children(`state ${model.state}`)
      ),
      CollapsibleBanner(h, {
        key: "maintenance",
        title: "Scheduled maintenance on Friday",
        description: "Water service to the east building pauses from 9am to noon. Plan around it for showers and laundry.",
        action: h.button
          .class("rounded-md border border-border px-2.5 py-1 text-xs")
          .attr("type", "button")
          .children("View schedule"),
        state: model.state,
        onStateChange: (state) => Message.StateChanged({ state })
      }),
      CollapsibleBanner(h, {
        key: "parking",
        title: "New guest parking policy",
        description: "Guest passes are now issued at the front desk and last 24 hours.",
        defaultState: "folded"
      }),
      CollapsibleBanner(h, { key: "quiet", title: "Quiet hours start at 10pm", dismissible: false })
    )
})
