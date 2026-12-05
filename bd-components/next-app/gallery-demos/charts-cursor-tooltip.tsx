"use client"
import { useRef, useState } from "react"

import { CursorTooltipBox } from "@/components/ui/charts/tooltip/cursor-tooltip-box"

const cells = [
  { name: "North", visits: 1240 },
  { name: "South", visits: 860 },
  { name: "East", visits: 1530 },
  { name: "West", visits: 470 },
]

export default function Demo() {
  const ref = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [visible, setVisible] = useState(false)
  const cell = cells[index]!
  return (
    <div className="relative h-64 w-[640px] rounded-md border border-border" ref={ref}>
      <div className="grid h-full grid-cols-4">
        {cells.map((c, i) => (
          <div
            className="flex items-center justify-center border-border border-r text-sm last:border-r-0"
            key={c.name}
            onPointerEnter={() => {
              setIndex(i)
              setVisible(true)
            }}
            onPointerLeave={() => setVisible(false)}
          >
            {c.name}
          </div>
        ))}
      </div>
      <CursorTooltipBox containerRef={ref} visible={visible}>
        <div className="flex flex-col gap-0.5">
          <div className="font-medium text-sm">{cell.name}</div>
          <div className="text-muted-foreground text-xs">{`${cell.visits} visits`}</div>
        </div>
      </CursorTooltipBox>
    </div>
  )
}
