import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Dropdown } from "@/components/ui/ix-dropdown"

const plans = [
  { value: "studio", label: "Studio", hint: "450 sq ft" },
  { value: "one", label: "One bedroom", hint: "640 sq ft" },
  { value: "two", label: "Two bedroom", hint: "940 sq ft" },
  { value: "three", label: "Three bedroom", hint: "1,210 sq ft", disabled: true },
  { value: "loft", label: "Loft", hint: "780 sq ft" },
  { value: "penthouse", label: "Penthouse", hint: "1,800 sq ft" },
  { value: "townhome", label: "Townhome", hint: "1,400 sq ft" },
  { value: "garden", label: "Garden level", hint: "700 sq ft" },
  { value: "accessible", label: "Accessible unit", hint: "820 sq ft" }
]

const parking = [
  { value: "none", label: "No parking" },
  { value: "covered", label: "Covered space" },
  { value: "garage", label: "Garage" }
]

const Message = UiSchema.TaggedEnum({
  PlanChanged: { value: Schema.String },
  ParkingChanged: { value: Schema.String }
})

export default Html.component({
  name: "IxDropdownDemo",
  model: Schema.Struct({ plan: Schema.String, parking: Schema.String }),
  message: Message
}).make({
  init: () => ({ plan: "one", parking: "none" }),
  update: {
    PlanChanged: ($, { value }) => $.evolve({ plan: value }),
    ParkingChanged: ($, { value }) => $.evolve({ parking: value })
  },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-4").children(
      h.div.class("flex items-start gap-3").children(
        Dropdown(h, {
          key: "plan",
          label: "Floor plan",
          items: plans,
          value: model.plan,
          onChange: (value) => Message.PlanChanged({ value })
        }),
        Dropdown(h, {
          key: "parking",
          label: "Parking",
          items: parking,
          defaultValue: "covered",
          onChange: (value) => Message.ParkingChanged({ value })
        }),
        Dropdown(h, { key: "pets", label: "Pets", items: parking, disabled: true })
      ),
      h.p.class("text-sm text-muted-foreground").children(`plan ${model.plan}, parking ${model.parking}`),
      Dropdown(h, { key: "amenities", label: "Amenities", items: [], emptyLabel: "No amenities listed" })
    )
})
