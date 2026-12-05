"use client"
import { useState } from "react"
import { CommandPalette, type CommandItem } from "@/components/ui/ix-command-palette"

const items: CommandItem[] = [
  { id: "new-file", label: "New file", hint: "Create a file", keywords: "create add", shortcut: ["Cmd", "N"] },
  { id: "open-file", label: "Open file", hint: "Browse the project", keywords: "find", shortcut: ["Cmd", "O"] },
  { id: "save-all", label: "Save all", hint: "Write every change", shortcut: ["Cmd", "S"] },
  { id: "toggle-sidebar", label: "Toggle sidebar", hint: "Show or hide the tree", keywords: "panel" },
  { id: "split-editor", label: "Split editor", hint: "Open a second pane", keywords: "pane right", shortcut: ["Cmd", "\\"] },
  { id: "format-document", label: "Format document", keywords: "prettier lint", shortcut: ["Shift", "Alt", "F"] },
  { id: "go-to-line", label: "Go to line", hint: "Jump in the file", shortcut: ["Ctrl", "G"] },
  { id: "rename-symbol", label: "Rename symbol", keywords: "refactor", shortcut: ["F2"] },
  { id: "open-settings", label: "Open settings", hint: "Preferences", keywords: "config preferences" },
  { id: "reload-window", label: "Reload window", keywords: "restart refresh" },
]

export default function Demo() {
  const [open, setOpen] = useState(false)
  const [last, setLast] = useState("none")
  return (
    <div className="flex w-[520px] flex-col gap-4 overflow-hidden [transform:translateZ(0)]">
      <CommandPalette
        items={items}
        label="Command palette"
        onSelect={(item) => setLast(item.id)}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground"
        >
          Open palette
        </button>
        <p className="text-sm text-muted-foreground">{`last command ${last}`}</p>
      </div>
      <CommandPalette
        items={items}
        open={open}
        label="Jump to command"
        placeholder="Jump to"
        onSelect={(item) => {
          setLast(item.id)
          setOpen(false)
        }}
        onDismiss={() => setOpen(false)}
      />
    </div>
  )
}
