import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Drawer } from "@/components/ui/ix-drawer"

const Message = UiSchema.TaggedEnum({
  FiltersChanged: { open: Schema.Boolean },
  MenuChanged: { open: Schema.Boolean }
})

const pill = "rounded-md border border-border px-3 py-1.5 text-left text-sm"

export default Html.component({
  name: "IxDrawerDemo",
  model: Schema.Struct({ filters: Schema.Boolean, menu: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ filters: false, menu: false }),
  update: {
    FiltersChanged: ($, { open }) => $.evolve({ filters: open }),
    MenuChanged: ($, { open }) => $.evolve({ menu: open })
  },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-3 overflow-hidden [transform:translateZ(0)]").children(
      h.div.class("flex items-center gap-2").children(
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.FiltersChanged({ open: true }))
          .children("Open filters"),
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.MenuChanged({ open: true }))
          .children("Open menu"),
        h.span
          .class("text-sm text-muted-foreground")
          .children(`filters ${model.filters ? "open" : "closed"}, menu ${model.menu ? "open" : "closed"}`)
      ),
      h.p
        .class("text-sm text-muted-foreground")
        .children(
          "The page behind a drawer goes inert while it is open. Press Escape or drag the header toward the edge to close it."
        ),
      Drawer(h, {
        key: "filters",
        open: model.filters,
        onOpenChange: (open) => Message.FiltersChanged({ open }),
        title: "Filters",
        description: "Narrow the listings",
        footer: h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.FiltersChanged({ open: false }))
          .children("Apply"),
        children: h.div.class("flex flex-col gap-2").children(
          h.button.class(pill).attr("type", "button").children("Studio"),
          h.button.class(pill).attr("type", "button").children("One bedroom"),
          h.button.class(pill).attr("type", "button").children("Two bedroom"),
          h.p
            .class("text-sm text-muted-foreground")
            .children("Pet friendly, covered parking and in-unit laundry are on by default.")
        )
      }),
      Drawer(h, {
        key: "menu",
        open: model.menu,
        onOpenChange: (open) => Message.MenuChanged({ open }),
        side: "left",
        width: 280,
        title: "Menu",
        closeLabel: "Close menu",
        children: h.p
          .class("text-sm text-muted-foreground")
          .children("Tours, applications, payments and maintenance requests.")
      })
    )
})
