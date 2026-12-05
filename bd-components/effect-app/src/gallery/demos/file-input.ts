import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { FileInput } from "@/components/ui/file-input"

const Message = UiSchema.TaggedEnum({ ChangedCount: { count: Schema.Number } })

export default Html.component({
  name: "FileInputDemo",
  model: Schema.Struct({ count: Schema.Number }),
  message: Message
}).make({
  init: () => ({ count: 0 }),
  update: { ChangedCount: ($, { count }) => $.evolve({ count }) },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-6").children(
      FileInput(h, {
        key: "images",
        multiple: true,
        accept: ".png,.jpg",
        maxSize: 5 * 1024 * 1024,
        onFileChange: (files) => Message.ChangedCount({ count: files.length }),
        attrs: { "aria-label": "Images" }
      }),
      h.p.class("text-sm text-muted-foreground").children(`Files: ${model.count}`),
      FileInput(h, { key: "single", attrs: { "aria-label": "Single" } }),
      FileInput(h, { key: "disabled", disabled: true, attrs: { "aria-label": "Disabled" } })
    )
})
