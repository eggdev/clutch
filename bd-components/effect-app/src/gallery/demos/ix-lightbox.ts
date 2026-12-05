import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Lightbox } from "@/components/ui/ix-lightbox"

const Message = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {}
})

export default Html.component({
  name: "IxLightboxDemo",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ open: false }),
  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false })
  },
  view: (h, model) =>
    h.div.class("flex w-[520px] flex-col gap-4 overflow-hidden [transform:translateZ(0)]").children(
      h.button
        .attr("id", "lightbox-origin")
        .attr("type", "button")
        .attr("aria-label", "Open image")
        .class("w-[200px] overflow-hidden rounded-lg border border-border")
        .on("click", Message.Opened())
        .children(
          h.img
            .attr("src", "/ix-blur-a.svg")
            .attr("alt", "Gradient poster")
            .attr("width", "200")
            .attr("height", "125")
            .class("block h-auto w-full")
        ),
      h.p.class("text-sm text-muted-foreground").children(model.open ? "viewer open" : "viewer closed"),
      Lightbox(h, {
        open: model.open,
        onClose: () => Message.Closed(),
        src: "/ix-blur-a.svg",
        alt: "Gradient poster",
        caption: "Gradient poster, 800 by 500",
        origin: "#lightbox-origin",
        width: 800,
        height: 500
      })
    )
})
