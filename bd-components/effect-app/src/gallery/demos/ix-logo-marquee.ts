import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { LogoMarquee, type LogoMarqueeItemOption } from "@/components/ui/ix-logo-marquee"

const Message = UiSchema.TaggedEnum({ SelectedItem: { label: Schema.String } })

const customers: ReadonlyArray<LogoMarqueeItemOption> = [
  { id: "northwind", label: "Northwind" },
  { id: "acme", label: "Acme" },
  { id: "globex", label: "Globex" },
  { id: "initech", label: "Initech" },
  { id: "umbrella", label: "Umbrella" },
  { id: "hooli", label: "Hooli" },
  { id: "stark", label: "Stark" },
  { id: "wayne", label: "Wayne" },
  { id: "wonka", label: "Wonka" }
]

const press: ReadonlyArray<LogoMarqueeItemOption> = [
  { id: "daily", label: "The Daily", href: "#daily" },
  { id: "weekly", label: "Weekly Review", href: "#weekly" },
  { id: "monthly", label: "Monthly", href: "#monthly" },
  { id: "tribune", label: "Tribune", href: "#tribune" }
]

const Demo = Html.component({
  name: "IxLogoMarqueeDemo",
  model: Schema.Struct({ picked: Schema.String }),
  message: Message
}).make({
  init: () => ({ picked: "none" }),
  update: { SelectedItem: ($, { label }) => $.evolve({ picked: label }) },
  view: (h, model) => {
    const mark = (item: LogoMarqueeItemOption) =>
      item.id === "umbrella" || item.id === "stark"
        ? h.span.class("inline-flex items-center gap-1.5").children(
          (h.svg as any)
            .attrs({ width: "14", height: "14", viewBox: "0 0 14 14", fill: "currentColor" })
            .children(h.rect.attrs({ width: "14", height: "14", rx: "4" } as any)),
          item.label
        )
        : null
    return h.div.class("flex flex-col gap-6").children(
      LogoMarquee(h, {
        key: "customers",
        items: customers,
        mark,
        paused: true,
        label: "Customers",
        onSelect: (item) => Message.SelectedItem({ label: item.label })
      }),
      LogoMarquee(h, { key: "press", items: press, paused: true, direction: "right", gap: 24, label: "Press" }),
      h.p.class("text-sm text-muted-foreground").children(`Selected: ${model.picked}`)
    )
  }
})

export default Demo
