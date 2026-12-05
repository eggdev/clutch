"use client"
import { HideOnScroll } from "@/components/ui/ix-hide-on-scroll"

const rows = Array.from({ length: 24 }, (_, i) => `Inspection note ${i + 1}: unit ${100 + i} walkthrough completed.`)

export default function Demo() {
  return (
    <div className="w-[420px]">
      <HideOnScroll
        maxHeight={240}
        label="Inspection notes"
        bar={
          <>
            <span className="text-sm font-medium">Inspections</span>
            <button type="button" className="ml-auto rounded-md border border-border px-2 py-1 text-xs">
              Filter
            </button>
          </>
        }
      >
        <ul className="flex flex-col gap-2 px-3 pb-3">
          {rows.map((text, i) => (
            <li key={i} className="text-sm text-muted-foreground">
              {text}
            </li>
          ))}
        </ul>
      </HideOnScroll>
    </div>
  )
}
