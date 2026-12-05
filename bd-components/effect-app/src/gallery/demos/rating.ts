import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Rating } from "@/components/ui/rating"

const Message = UiSchema.TaggedEnum({ Rated: { value: Schema.Number } })

export default Html.component({
  name: "RatingDemo",
  model: Schema.Struct({ rating: Schema.Number }),
  message: Message
}).make({
  init: () => ({ rating: 3 }),
  update: {
    Rated: ($, { value }) => $.evolve({ rating: value })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-6").children(
      Rating(h, { key: "editable", value: model.rating, onChange: (value) => Message.Rated({ value }) }),
      Rating(h, { key: "large", value: 4, size: "lg", readonly: true }),
      Rating(h, { key: "small", value: 2, size: "sm" })
    )
})
