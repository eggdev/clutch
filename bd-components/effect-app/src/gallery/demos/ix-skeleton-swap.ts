import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { SkeletonSwap } from "@/components/ui/ix-skeleton-swap"
import { Timer } from "@/components/ui/_motion-small-b"
import { gated } from "../ai-start-gate.ts"

const Message = UiSchema.TaggedEnum({ Ready: {} })

const Loader = Html.component({
  name: "IxSkeletonSwapLoader",
  model: Schema.Struct({ ready: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ ready: false }),
  update: { Ready: ($) => $.evolve({ ready: true }) },
  view: (h, model) =>
    h.div
      .class("w-[360px]")
      .onMount(Timer({ token: "ready", ms: 2000 }).pipe(Mount.map(() => Message.Ready())))
      .children(
        SkeletonSwap(h, {
          key: "unit",
          ready: model.ready,
          lines: 3,
          label: "Unit summary",
          children: h.p
            .class("text-sm leading-[21px]")
            .children("Two bedrooms, two baths, and a balcony that faces the courtyard. Hardwood floors run throughout.")
        })
      )
})

export default gated("IxSkeletonSwapDemo", (h) => Loader(h, { key: "loader" }))
