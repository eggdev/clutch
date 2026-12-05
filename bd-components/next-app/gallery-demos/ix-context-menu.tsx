"use client"
import { useState } from "react"
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ix-context-menu"

// The "Share link" row has its own `onSelect`, as well as the menu's.
const itemsFor = (onShare: () => void): ContextMenuItem[] => [
  { id: "open", label: "Open", shortcut: "Enter" },
  { id: "rename", label: "Rename", shortcut: "F2" },
  { id: "duplicate", label: "Duplicate", shortcut: "Cmd D" },
  { id: "sep-1", type: "separator" },
  { id: "share", label: "Share link", onSelect: onShare },
  { id: "archive", label: "Archive", disabled: true },
  { id: "sep-2", type: "separator" },
  { id: "delete", label: "Delete", shortcut: "Del" },
]

export default function Demo() {
  const [last, setLast] = useState("none")
  const [shared, setShared] = useState(0)
  const items = itemsFor(() => setShared((n) => n + 1))
  return (
    <div className="flex w-[480px] flex-col gap-4 overflow-hidden [transform:translateZ(0)]">
      <ContextMenu
        items={items}
        label="File actions"
        onSelect={setLast}
        className="grid h-48 place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground"
      >
        Right-click anywhere in this area
      </ContextMenu>
      <p className="text-sm text-muted-foreground">{`last action ${last}, shared ${shared}`}</p>
      <ContextMenu
        items={items}
        disabled
        className="rounded-lg border border-border p-3 text-sm text-muted-foreground"
      >
        Menu disabled here
      </ContextMenu>
    </div>
  )
}
