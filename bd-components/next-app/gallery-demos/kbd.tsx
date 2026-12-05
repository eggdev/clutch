"use client"
import { Kbd } from "@/components/ui/kbd"

export default function Demo() {
  return (
    <div className="flex flex-col gap-3 text-sm text-muted-foreground">
      <div className="flex items-center gap-2">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
        <span>Open the command menu</span>
      </div>
      <div className="flex items-center gap-2">
        <Kbd>Shift</Kbd>
        <Kbd>Enter</Kbd>
        <Kbd className="text-base">Esc</Kbd>
      </div>
    </div>
  )
}
