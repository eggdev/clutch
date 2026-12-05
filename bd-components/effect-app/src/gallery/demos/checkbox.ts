import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Checkbox } from "@/components/ui/checkbox"

const Message = UiSchema.TaggedEnum({
  ChangedControlled: { checked: Schema.Boolean },
  ChangedChild: { index: Schema.Number, checked: Schema.Boolean },
  ChangedParent: { checked: Schema.Boolean }
})

const row = <M>(h: Html.H<M>, control: unknown, htmlFor: string, label: string) =>
  h.div.class("flex items-center gap-2").children(
    control as any,
    h.label.class("text-sm").attr("for", htmlFor).children(label)
  )

export default Html.component({
  name: "CheckboxDemo",
  model: Schema.Struct({ checked: Schema.Boolean, children: Schema.Array(Schema.Boolean) }),
  message: Message
}).make({
  init: () => ({ checked: false, children: [false, false] }),
  update: {
    ChangedControlled: ($, { checked }) => $.evolve({ checked }),
    ChangedChild: ($, { index, checked }) =>
      $.evolve({ children: $.model.children.map((c, i) => (i === index ? checked : c)) }),
    ChangedParent: ($, { checked }) => $.evolve({ children: [checked, checked] })
  },
  view: (h, model) => {
    const all = model.children.every(Boolean)
    const some = model.children.some(Boolean)
    return h.div.class("flex flex-col gap-4").children(
      row(h, Checkbox(h, { id: "terms" }), "terms", "Accept terms"),
      row(h, Checkbox(h, { id: "news", defaultChecked: true }), "news", "Newsletter"),
      row(h, Checkbox(h, { id: "off", disabled: true }), "off", "Disabled"),
      row(h, Checkbox(h, { id: "off-on", disabled: true, defaultChecked: true }), "off-on", "Disabled checked"),
      row(
        h,
        Checkbox(h, {
          id: "controlled",
          checked: model.checked,
          onCheckedChange: (checked) => Message.ChangedControlled({ checked })
        }),
        "controlled",
        `Controlled: ${model.checked ? "on" : "off"}`
      ),
      row(h, Checkbox(h, { id: "mixed", defaultChecked: "indeterminate" }), "mixed", "Indeterminate"),
      row(
        h,
        Checkbox(h, { id: "mixed-off", defaultChecked: "indeterminate", disabled: true }),
        "mixed-off",
        "Indeterminate disabled"
      ),
      row(
        h,
        Checkbox(h, {
          id: "parent",
          checked: all ? true : some ? "indeterminate" : false,
          onCheckedChange: (checked) => Message.ChangedParent({ checked })
        }),
        "parent",
        "Select all"
      ),
      row(
        h,
        Checkbox(h, {
          id: "child-a",
          checked: model.children[0] === true,
          onCheckedChange: (checked) => Message.ChangedChild({ index: 0, checked })
        }),
        "child-a",
        "Child A"
      ),
      row(
        h,
        Checkbox(h, {
          id: "child-b",
          checked: model.children[1] === true,
          onCheckedChange: (checked) => Message.ChangedChild({ index: 1, checked })
        }),
        "child-b",
        "Child B"
      )
    )
  }
})
