import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { RadioGroup } from "@/components/ui/radio-group"

const Message = UiSchema.TaggedEnum({ ChangedPlan: { plan: Schema.String } })

export default Html.component({
  name: "RadioGroupDemo",
  model: Schema.Struct({ plan: Schema.String }),
  message: Message
}).make({
  init: () => ({ plan: "pro" }),
  update: { ChangedPlan: ($, { plan }) => $.evolve({ plan }) },
  view: (h, model) => {
    const row = (control: unknown, id: string, label: string) =>
      h.div.class("flex items-center gap-2").children(control as any, h.label.class("text-sm").attr("for", id).children(label))
    return h.div.class("flex flex-col gap-8").children(
      RadioGroup(h, {
        key: "density",
        defaultValue: "comfortable",
        attrs: { "aria-label": "Density" },
        view: (g) =>
          g.root().children(
            row(g.item("default", { id: "r1" }), "r1", "Default"),
            row(g.item("comfortable", { id: "r2" }), "r2", "Comfortable"),
            row(g.item("compact", { id: "r3", disabled: true }), "r3", "Compact (disabled)"),
            row(g.item("spacious", { id: "r4" }), "r4", "Spacious")
          )
      }),
      RadioGroup(h, {
        key: "plan",
        value: model.plan,
        onValueChange: (plan) => Message.ChangedPlan({ plan }),
        className: "grid-cols-3 gap-4",
        attrs: { "aria-label": "Plan" },
        view: (g) =>
          g.root().children(
            row(g.item("free", { id: "p1" }), "p1", "Free"),
            row(g.item("pro", { id: "p2" }), "p2", "Pro"),
            row(g.item("team", { id: "p3" }), "p3", "Team")
          )
      }),
      h.p.class("text-sm text-muted-foreground").children(`Plan: ${model.plan}`)
    )
  }
})
