import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ScrollSpy } from "@/components/ui/ix-scroll-spy"

const sections = [
  { id: "spy-overview", label: "Overview" },
  { id: "spy-features", label: "Features" },
  { id: "spy-pricing", label: "Pricing" },
  { id: "spy-reviews", label: "Reviews" },
  { id: "spy-faq", label: "FAQ" }
]

const copy =
  "Each section is tall enough that the strip above has to follow the scroll position. The line that picks the active section moves down the container as it scrolls, so the last section can become active even when it is shorter than the container."

const Message = UiSchema.TaggedEnum({ Changed: { id: Schema.String } })

export default Html.component({
  name: "IxScrollSpyDemo",
  model: Schema.Struct({ active: Schema.String }),
  message: Message
}).make({
  init: () => ({ active: "none" }),
  update: { Changed: ($, { id }) => $.evolve({ active: id }) },
  view: (h, model) =>
    h.div.class("flex w-[560px] flex-col gap-4").children(
      ScrollSpy(h, {
        key: "spy",
        sections,
        rootId: "spy-root",
        offset: 24,
        onChange: (id) => Message.Changed({ id })
      }),
      h.div
        .attr("id", "spy-root")
        .attr("tabindex", "0")
        .class("h-[300px] overflow-y-auto rounded-lg border border-border p-4")
        .children(
          sections.map((section) =>
            h.section
              .key(section.id)
              .attr("id", section.id)
              .class("mb-6 h-[200px] outline-none")
              .children(
                h.h2.class("mb-2 text-base font-medium").children(section.label),
                h.p.class("text-sm text-muted-foreground").children(copy)
              )
          )
        ),
      h.p.class("text-sm text-muted-foreground").children(`Active: ${model.active}`)
    )
})
