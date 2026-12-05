"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { NewItemsPill, useNewItems } from "@/components/ui/ix-new-items-pill"

export default function Demo() {
  const [ids, setIds] = useState(() => Array.from({ length: 12 }, (_, i) => 12 - i))
  const { scrollProps, unread, jump } = useNewItems<HTMLDivElement>({ itemCount: ids.length })
  return (
    <div className="flex w-[420px] flex-col gap-3">
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setIds((list) => [list[0] + 1, ...list])}>
          Add item
        </Button>
        <Button size="sm" variant="secondary" onClick={() => jump()}>
          Jump to top
        </Button>
      </div>
      <div className="relative">
        <div {...scrollProps} className="h-56 overflow-y-auto rounded-md border border-border">
          <ul>
            {ids.map((id) => (
              <li key={id} className="flex h-10 items-center border-b border-border px-3 text-sm">
                {`Message ${id}`}
              </li>
            ))}
          </ul>
        </div>
        <NewItemsPill count={unread} onJump={jump} />
      </div>
    </div>
  )
}
