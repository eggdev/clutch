"use client"
import { useState } from "react"
import { Tooltip, TooltipGroup } from "@/components/ui/ix-tooltip-group"

const button =
  "h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"

export default function Demo() {
  const [warm, setWarm] = useState(false)
  return (
    <div className="flex w-[520px] flex-col gap-10 pt-12">
      <TooltipGroup className="flex gap-3" onWarmChange={setWarm}>
        <Tooltip label="Bold">
          <button type="button" className={button}>Bold</button>
        </Tooltip>
        <Tooltip label="Italic text style">
          <button type="button" className={button}>Italic</button>
        </Tooltip>
        <Tooltip label="Underline">
          <button type="button" className={button}>Underline</button>
        </Tooltip>
        <Tooltip label="Strikethrough with a longer label">
          <button type="button" className={button}>Strike</button>
        </Tooltip>
      </TooltipGroup>
      <p className="text-sm text-muted-foreground">{`warm ${warm}`}</p>
      <Tooltip label="Below the trigger" side="bottom">
        <button type="button" className={button}>Solo</button>
      </Tooltip>
    </div>
  )
}
