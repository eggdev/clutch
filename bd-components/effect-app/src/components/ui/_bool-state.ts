/**
 * Radix's controllable boolean state (`checked` / `defaultChecked` +
 * `onCheckedChange`, `pressed` / `defaultPressed` + `onPressedChange`) as a
 * headless component, shared by Switch, Checkbox and Toggle.
 *
 * Uncontrolled it keeps the value in its Model. Controlled (`checked` set) it
 * keeps nothing and only reports what the user asked for.
 */
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

const BoolMessage = UiSchema.TaggedEnum({
  ClickedRoot: {},
  PressedEnter: {}
})

export const BoolEvents = UiSchema.TaggedEnum({
  Changed: { checked: Schema.Boolean }
})

export const BoolState = Html.component({
  name: "BoolState",
  props: Schema.Struct({
    checked: Schema.optional(Schema.Boolean),
    defaultChecked: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: BoolMessage,
  events: BoolEvents
}).make({
  init: ($) => ({ checked: $.props.defaultChecked ?? false }),
  update: {
    ClickedRoot: ($) => {
      if ($.props.disabled === true) return $.model
      const checked = !($.props.checked ?? $.model.checked)
      return $.props.checked === undefined
        ? $.evolve({ checked }).emit(BoolEvents.Changed({ checked }))
        : $.emit(BoolEvents.Changed({ checked }))
    },
    // Radix's checkbox cancels Enter so only Space toggles it.
    PressedEnter: ($) => $.model
  },
  parts: (p, model) => ({
    /** The value to draw: the prop when controlled, else the Model's. */
    checked: p.props.checked ?? model.checked,
    /** The click that toggles. */
    press: p.part("button", (b) => b.on("click", BoolMessage.ClickedRoot())),
    /** Cancels Enter's click (a checkbox toggles on Space only). */
    cancelEnter: p.part("button", (b) =>
      b.on("keydown", ({ key }) => (key === "Enter" ? BoolMessage.PressedEnter() : undefined), {
        preventDefault: true
      }))
  })
})
export type BoolParts = Parameters<Parameters<typeof BoolState>[1]["view"]>[0]
