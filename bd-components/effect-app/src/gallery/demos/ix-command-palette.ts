import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { CommandPalette, type CommandItem } from "@/components/ui/ix-command-palette"

const items: ReadonlyArray<CommandItem> = [
  { id: "new-file", label: "New file", hint: "Create a file", keywords: "create add", shortcut: ["Cmd", "N"] },
  { id: "open-file", label: "Open file", hint: "Browse the project", keywords: "find", shortcut: ["Cmd", "O"] },
  { id: "save-all", label: "Save all", hint: "Write every change", shortcut: ["Cmd", "S"] },
  { id: "toggle-sidebar", label: "Toggle sidebar", hint: "Show or hide the tree", keywords: "panel" },
  { id: "split-editor", label: "Split editor", hint: "Open a second pane", keywords: "pane right", shortcut: ["Cmd", "\\"] },
  { id: "format-document", label: "Format document", keywords: "prettier lint", shortcut: ["Shift", "Alt", "F"] },
  { id: "go-to-line", label: "Go to line", hint: "Jump in the file", shortcut: ["Ctrl", "G"] },
  { id: "rename-symbol", label: "Rename symbol", keywords: "refactor", shortcut: ["F2"] },
  { id: "open-settings", label: "Open settings", hint: "Preferences", keywords: "config preferences" },
  { id: "reload-window", label: "Reload window", keywords: "restart refresh" }
]

const Message = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  Ran: { id: Schema.String },
  RanFromLayer: { id: Schema.String }
})

export default Html.component({
  name: "IxCommandPaletteDemo",
  model: Schema.Struct({ open: Schema.Boolean, last: Schema.String }),
  message: Message
}).make({
  init: () => ({ open: false, last: "none" }),
  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    Ran: ($, { id }) => $.evolve({ last: id }),
    RanFromLayer: ($, { id }) => $.evolve({ last: id, open: false })
  },
  view: (h, model) =>
    h.div.class("flex w-[520px] flex-col gap-4 overflow-hidden [transform:translateZ(0)]").children(
      CommandPalette(h, {
        key: "inline",
        items,
        label: "Command palette",
        onSelect: (item) => Message.Ran({ id: item.id })
      }),
      h.div.class("flex items-center gap-3").children(
        h.button
          .attr("type", "button")
          .class("h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground")
          .on("click", Message.Opened())
          .children("Open palette"),
        h.p.class("text-sm text-muted-foreground").children(`last command ${model.last}`)
      ),
      CommandPalette(h, {
        key: "layer",
        items,
        open: model.open,
        label: "Jump to command",
        placeholder: "Jump to",
        onSelect: (item) => Message.RanFromLayer({ id: item.id }),
        onDismiss: () => Message.Closed()
      })
    )
})
