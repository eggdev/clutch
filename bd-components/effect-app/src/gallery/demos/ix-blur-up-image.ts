import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { BlurUpImage } from "@/components/ui/ix-blur-up-image"

const PLACEHOLDER =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='10'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%234f46e5'/%3E%3Cstop offset='1' stop-color='%23ec4899'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='16' height='10' fill='url(%23g)'/%3E%3C/svg%3E"

const BROKEN = "data:image/png;base64,AAAA"

const Message = UiSchema.TaggedEnum({ ClickedSwap: {}, ClickedRemount: {} })

export default Html.component({
  name: "BlurUpImageDemo",
  model: Schema.Struct({ version: Schema.Number, generation: Schema.Number }),
  message: Message
}).make({
  init: () => ({ version: 1, generation: 0 }),
  update: {
    ClickedSwap: ($) => $.evolve({ version: (n) => n + 1 }),
    ClickedRemount: ($) => $.evolve({ generation: (n) => n + 1 })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-6").children(
      h.div.class("grid grid-cols-3 gap-6").children(
        h.div.class("flex flex-col gap-2").children(
          h.p.class("text-sm text-muted-foreground").children("With placeholder"),
          BlurUpImage(h, {
            key: `placeholder-${model.generation}`,
            src: `/ix-blur-a.svg?v=${model.version}`,
            alt: "Mountains at dusk",
            width: 400,
            height: 250,
            placeholder: PLACEHOLDER
          })
        ),
        h.div.class("flex flex-col gap-2").children(
          h.p.class("text-sm text-muted-foreground").children("Color only"),
          BlurUpImage(h, {
            key: `color-${model.generation}`,
            src: "/ix-blur-b.svg",
            alt: "Teal shapes",
            width: 400,
            height: 250,
            color: "#334155",
            radius: 14
          })
        ),
        h.div.class("flex flex-col gap-2").children(
          h.p.class("text-sm text-muted-foreground").children("Failed to load"),
          BlurUpImage(h, {
            key: `error-${model.generation}`,
            src: BROKEN,
            alt: "Broken",
            width: 400,
            height: 250,
            radius: 6
          })
        )
      ),
      h.div.children(
        h.button
          .attr("type", "button")
          .class("rounded-md border border-border px-3 py-1.5 text-sm")
          .on("click", Message.ClickedSwap())
          .children("Reload first image"),
        h.button
          .attr("type", "button")
          .class("ml-2 rounded-md border border-border px-3 py-1.5 text-sm")
          .on("click", Message.ClickedRemount())
          .children("Remount all")
      )
    )
})
