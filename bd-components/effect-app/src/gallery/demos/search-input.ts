import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { SearchInput } from "@/components/ui/search-input"

const Message = UiSchema.TaggedEnum({ Typed: { value: Schema.String }, Cleared: {} })

export default Html.component({
  name: "SearchInputDemo",
  model: Schema.Struct({ query: Schema.String }),
  message: Message
}).make({
  init: () => ({ query: "" }),
  update: {
    Typed: (_, { value }) => ({ query: value }),
    Cleared: () => ({ query: "" })
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-4").children(
      SearchInput(h, {
        value: model.query,
        attrs: { placeholder: "Search residents" },
        onInput: (value) => Message.Typed({ value }),
        onClear: () => Message.Cleared()
      }),
      SearchInput(h, { attrs: { placeholder: "Disabled search", disabled: "" } })
    )
})
