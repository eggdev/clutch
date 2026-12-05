import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { NewItems, NewItemsJump } from "@/components/ui/ix-new-items-pill"

const Message = UiSchema.TaggedEnum({ ClickedAddItem: {}, ClickedJump: {} })

const Demo = Html.component({
  name: "IxNewItemsPillDemo",
  model: Schema.Struct({ newest: Schema.Number, count: Schema.Number }),
  message: Message
}).make({
  init: () => ({ newest: 12, count: 12 }),
  update: {
    ClickedAddItem: ($) => $.evolve({ newest: (n) => n + 1, count: (n) => n + 1 }),
    // `jump()`, called by something other than the pill.
    ClickedJump: ($) => $.run(NewItemsJump.make({ key: "feed" }))
  },
  view: (h, model) => {
    const ids = Array.from({ length: model.count }, (_, i) => model.newest - i)
    return h.div.class("flex w-[420px] flex-col gap-3").children(
      h.div.class("flex gap-2").children(
        Button(h, { size: "sm" }).on("click", Message.ClickedAddItem()).children("Add item"),
        Button(h, { size: "sm", variant: "secondary" }).on("click", Message.ClickedJump()).children("Jump to top")
      ),
      NewItems(h, {
        key: "feed",
        itemCount: model.count,
        view: (feed) =>
          h.div.class("relative").children(
            feed.scroll(h.div.class("h-56 overflow-y-auto rounded-md border border-border")).children(
              h.ul.children(
                ids.map((id) =>
                  h.li.key(String(id)).class("flex h-10 items-center border-b border-border px-3 text-sm").children(`Message ${id}`)
                )
              )
            ),
            feed.pill()
          )
      })
    )
  }
})

export default Demo
