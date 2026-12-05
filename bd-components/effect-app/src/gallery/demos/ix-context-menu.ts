import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ContextMenu, type ContextMenuItem } from "@/components/ui/ix-context-menu"

// The "Share link" row has its own `onSelect`, as well as the menu's.
const itemsFor = (onShare: () => any): ReadonlyArray<ContextMenuItem> => [
  { id: "open", label: "Open", shortcut: "Enter" },
  { id: "rename", label: "Rename", shortcut: "F2" },
  { id: "duplicate", label: "Duplicate", shortcut: "Cmd D" },
  { id: "sep-1", type: "separator" },
  { id: "share", label: "Share link", onSelect: onShare },
  { id: "archive", label: "Archive", disabled: true },
  { id: "sep-2", type: "separator" },
  { id: "delete", label: "Delete", shortcut: "Del" }
]

const Message = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
  Shared: {}
})

export default Html.component({
  name: "IxContextMenuDemo",
  model: Schema.Struct({ last: Schema.String, shared: Schema.Number }),
  message: Message
}).make({
  init: () => ({ last: "none", shared: 0 }),
  update: {
    Selected: ($, { id }) => $.evolve({ last: id }),
    Shared: ($) => $.evolve({ shared: (n) => n + 1 })
  },
  view: (h, model) => {
    const items = itemsFor(() => Message.Shared())
    return h.div.class("flex w-[480px] flex-col gap-4 overflow-hidden [transform:translateZ(0)]").children(
      ContextMenu(h, {
        key: "files",
        items,
        label: "File actions",
        onSelect: (id) => Message.Selected({ id }),
        className: "grid h-48 place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground",
        children: "Right-click anywhere in this area"
      }),
      h.p.class("text-sm text-muted-foreground").children(`last action ${model.last}, shared ${model.shared}`),
      ContextMenu(h, {
        key: "locked",
        items,
        disabled: true,
        className: "rounded-lg border border-border p-3 text-sm text-muted-foreground",
        children: "Menu disabled here"
      })
    )
  }
})
