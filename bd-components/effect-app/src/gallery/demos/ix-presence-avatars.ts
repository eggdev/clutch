import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { PresenceAvatars } from "@/components/ui/ix-presence-avatars"

const everyone = [
  { id: "ada", name: "Ada Lovelace" },
  { id: "grace", name: "Grace Hopper" },
  { id: "alan", name: "Alan Turing" },
  { id: "katherine", name: "Katherine Johnson" },
  { id: "margaret", name: "Margaret Hamilton" },
  { id: "linus", name: "Linus Torvalds" },
  { id: "barbara", name: "Barbara Liskov" }
]

const Message = UiSchema.TaggedEnum({ Joined: {}, Left: {}, Picked: { names: Schema.String } })

const button = "rounded-md border border-border px-2 py-1 text-xs"

export default Html.component({
  name: "IxPresenceAvatarsDemo",
  model: Schema.Struct({ ids: Schema.Array(Schema.String), picked: Schema.String }),
  message: Message
}).make({
  init: () => ({ ids: everyone.slice(0, 3).map((p) => p.id), picked: "none" }),
  update: {
    Joined: ($) => {
      const next = everyone.find((p) => !$.model.ids.includes(p.id))
      return next === undefined ? $.model : $.evolve({ ids: [...$.model.ids, next.id] })
    },
    Left: ($) => $.evolve({ ids: $.model.ids.slice(1) }),
    Picked: ($, { names }) => $.evolve({ picked: names })
  },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-4").children(
      PresenceAvatars(h, {
        key: "here",
        people: model.ids.map((id) => everyone.find((p) => p.id === id)!),
        max: 4,
        label: "Viewing this page",
        onOverflowSelect: (hidden) => Message.Picked({ names: hidden.map((p) => p.name).join(", ") })
      }),
      h.div.class("flex gap-2").children(
        h.button.key("join").attr("type", "button").class(button).on("click", Message.Joined()).children("Join"),
        h.button.key("leave").attr("type", "button").class(button).on("click", Message.Left()).children("Leave")
      ),
      h.p.class("text-xs text-muted-foreground").children(`Hidden: ${model.picked}`)
    )
})
