import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { CheckboxGroup } from "@/components/ui/checkbox-group"

const Message = UiSchema.TaggedEnum({
  ChangedFruit: { value: Schema.Array(Schema.String) },
  ChangedDays: { value: Schema.Array(Schema.String) },
  ChangedChannels: { value: Schema.Array(Schema.String) }
})

export default Html.component({
  name: "CheckboxGroupDemo",
  model: Schema.Struct({
    fruit: Schema.Array(Schema.String),
    days: Schema.Array(Schema.String),
    channels: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ fruit: ["banana", "cherry"], days: [], channels: ["email"] }),
  update: {
    ChangedFruit: ($, { value }) => $.evolve({ fruit: value }),
    ChangedDays: ($, { value }) => $.evolve({ days: value }),
    ChangedChannels: ($, { value }) => $.evolve({ channels: value })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-8").children(
      CheckboxGroup(h, {
        key: "fruit",
        attrs: { "aria-label": "Fruit" },
        name: "fruit",
        value: model.fruit,
        onValueChange: (value) => Message.ChangedFruit({ value }),
        options: [
          { value: "apple", label: "Apple", description: "Crisp and sweet" },
          { value: "banana", label: "Banana", description: "Rich in potassium" },
          { value: "cherry", label: "Cherry" },
          { value: "durian", label: "Durian", description: "Not available", disabled: true }
        ]
      }),
      CheckboxGroup(h, {
        key: "days",
        attrs: { "aria-label": "Days" },
        orientation: "horizontal",
        value: model.days,
        onValueChange: (value) => Message.ChangedDays({ value }),
        options: [
          { value: "mon", label: "Mon" },
          { value: "tue", label: "Tue" },
          { value: "wed", label: "Wed" }
        ]
      }),
      // Labels and descriptions take any content, as the original's `ReactNode`.
      CheckboxGroup(h, {
        key: "channels",
        attrs: { "aria-label": "Channels" },
        value: model.channels,
        onValueChange: (value) => Message.ChangedChannels({ value }),
        options: [
          {
            value: "email",
            label: h.span.class("inline-flex items-center gap-1.5").children(
              h.span.class("size-2 rounded-full bg-emerald-500"),
              "Email"
            ),
            description: ["Sent ", h.em.children("daily"), " at ", h.strong.children("8am")]
          },
          {
            value: "push",
            label: ["Push ", h.code.class("text-xs").children("beta")],
            description: h.span.class("underline").children("Needs the app")
          },
          { value: "sms", label: "SMS", description: "" }
        ]
      }),
      h.p.class("text-sm text-muted-foreground").children(`Selected: ${model.fruit.join(", ") || "none"}`),
      h.p.class("text-sm text-muted-foreground").children(`Channels: ${model.channels.join(", ") || "none"}`)
    )
})
