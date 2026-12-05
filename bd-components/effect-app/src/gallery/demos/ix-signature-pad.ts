import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { SignaturePad, SignaturePadStrokesSchema } from "@/components/ui/ix-signature-pad"
import {
  SignaturePadClear,
  SignaturePadPreview,
  SignaturePadRedo,
  SignaturePadSave,
  SignaturePadUndo
} from "@/components/ui/ix-signature-pad-controls"

const Message = UiSchema.TaggedEnum({
  ChangedValue: { count: Schema.Number },
  Saved: { strokes: SignaturePadStrokesSchema }
})

const Demo = Html.component({
  name: "IxSignaturePadDemo",
  model: Schema.Struct({ count: Schema.Number, saved: SignaturePadStrokesSchema }),
  message: Message
}).make({
  init: () => ({ count: 0, saved: [] }),
  update: {
    ChangedValue: ($, { count }) => $.evolve({ count }),
    Saved: ($, { strokes }) => $.evolve({ saved: strokes })
  },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-3").children(
      SignaturePad(h, {
        key: "main",
        onValueChange: (value) => Message.ChangedValue({ count: value.length }),
        view: (pad) =>
          pad.root().children(
            pad.area({
              children: [
                pad.guide(),
                pad.placeholder(),
                pad.controls().children(
                  SignaturePadUndo(pad),
                  SignaturePadRedo(pad),
                  SignaturePadClear(pad),
                  SignaturePadSave(pad, { onSave: (_value, strokes) => Message.Saved({ strokes }) })
                )
              ]
            })
          )
      }),
      h.p.class("text-sm text-muted-foreground").children(`Strokes: ${model.count}`),
      h.div.class("flex h-16 items-center rounded-md border border-border px-3").children(
        model.saved.length === 0
          ? h.span.class("text-sm text-muted-foreground").children("No saved signature")
          : SignaturePadPreview(h, { strokes: model.saved, className: "h-10 w-auto" })
      )
    )
})

export default Demo
