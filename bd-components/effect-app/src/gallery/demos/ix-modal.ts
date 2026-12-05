import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Modal } from "@/components/ui/ix-modal"

const long = Array.from({ length: 14 }, (_, i) => `Clause ${i + 1}: residents agree to the community guidelines for unit ${300 + i}.`).join(" ")

const Message = UiSchema.TaggedEnum({
  TourChanged: { open: Schema.Boolean },
  TermsChanged: { open: Schema.Boolean }
})

export default Html.component({
  name: "IxModalDemo",
  model: Schema.Struct({ tour: Schema.Boolean, terms: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ tour: false, terms: false }),
  update: {
    TourChanged: ($, { open }) => $.evolve({ tour: open }),
    TermsChanged: ($, { open }) => $.evolve({ terms: open })
  },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-3 overflow-hidden [transform:translateZ(0)]").children(
      h.div.class("flex items-center gap-2").children(
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.TourChanged({ open: true }))
          .children("Book a tour"),
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.TermsChanged({ open: true }))
          .children("Read terms"),
        h.span
          .class("text-sm text-muted-foreground")
          .children(`tour ${model.tour ? "open" : "closed"}, terms ${model.terms ? "open" : "closed"}`)
      ),
      h.p
        .class("text-sm text-muted-foreground")
        .children("A modal traps focus, locks scroll and mutes the page behind it. Escape or a click on the scrim closes it."),
      Modal(h, {
        key: "tour",
        open: model.tour,
        onClose: () => Message.TourChanged({ open: false }),
        title: "Book a tour",
        description: "Pick a time and we will confirm by email.",
        initialFocus: "input",
        footer: [
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .attr("type", "button")
            .on("click", Message.TourChanged({ open: false }))
            .children("Cancel"),
          h.button
            .class("rounded-md border border-border bg-primary px-3 py-1 text-sm text-primary-foreground")
            .attr("type", "button")
            .on("click", Message.TourChanged({ open: false }))
            .children("Confirm")
        ],
        children: h.label.class("flex flex-col gap-1").children(
          h.span.class("text-muted-foreground").children("Name"),
          h.input
            .class("rounded-md border border-border bg-background px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring")
            .attr("placeholder", "Your name")
        )
      }),
      Modal(h, {
        key: "terms",
        open: model.terms,
        onClose: () => Message.TermsChanged({ open: false }),
        title: "Community terms",
        showClose: false,
        closeOnBackdrop: false,
        maxWidth: 380,
        maxHeight: "320px",
        footer: h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.TermsChanged({ open: false }))
          .children("Got it"),
        children: h.p.children(long)
      })
    )
})
