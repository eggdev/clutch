"use client"
import { StickyHeader } from "@/components/ui/ix-sticky-header"

export default function Demo() {
  return (
    <div className="w-[420px]">
      <StickyHeader title="Inspection notes" subtitle="Building A, level 3" maxHeight={260}>
        <ul className="flex flex-col gap-2 px-4 pb-4">
          {Array.from({ length: 24 }, (_, i) => (
            <li key={i} className="text-sm text-muted-foreground">
              {`Unit ${100 + i} walkthrough completed with no open items.`}
            </li>
          ))}
        </ul>
      </StickyHeader>
    </div>
  )
}
