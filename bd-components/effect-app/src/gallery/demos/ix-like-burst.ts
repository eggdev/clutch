import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { LikeBurst, LikeBurstToggle } from "@/components/ui/ix-like-burst"

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 300))

const Message = UiSchema.TaggedEnum({ ClickedToggle: {}, Toggled: { liked: Schema.Boolean } })

export default Html.component({
  name: "IxLikeBurstDemo",
  model: Schema.Struct({ toggles: Schema.Number }),
  message: Message
}).make({
  init: () => ({ toggles: 0 }),
  // `ref.current.toggle()`: the handle's toggle, as a Command.
  update: {
    ClickedToggle: ($) => $.run(LikeBurstToggle.make({ key: "saved" })),
    Toggled: ($) => $.evolve({ toggles: (n) => n + 1 })
  },
  view: (h, model) =>
    h.div.class("flex items-center gap-6").children(
      LikeBurst(h, { key: "plain", initialCount: 128 }),
      LikeBurst(h, {
        key: "saved",
        initialLiked: true,
        initialCount: 1204,
        onCommit: save,
        onToggle: (liked) => Message.Toggled({ liked }),
        label: "Like post",
        activeLabel: "Liked"
      }),
      LikeBurst(h, { key: "off", initialCount: 9, disabled: true }),
      Button(h, { size: "sm", variant: "secondary" }).on("click", Message.ClickedToggle()).children("Toggle saved"),
      h.span.class("text-sm text-muted-foreground").children(`presses ${model.toggles}`)
    )
})
