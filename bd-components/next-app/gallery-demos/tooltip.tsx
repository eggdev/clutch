"use client"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const sides = ["top", "right", "bottom", "left"] as const
// The trigger's `data-state` shows as its border: Radix writes `instant-open` when focus (or a
// provider's skip window) opened the tooltip and `delayed-open` after the hover delay.
const stateClass = "data-[state=instant-open]:border-primary data-[state=delayed-open]:border-ring"
const label = (side: string) => `${side.slice(0, 1).toUpperCase()}${side.slice(1)}`

export default function Demo() {
  return (
    <TooltipProvider>
      <div className="flex flex-col gap-24 pl-32 pt-24">
        <div className="ml-40 flex gap-10">
          {sides.map((side) => (
            <Tooltip key={side}>
              <TooltipTrigger asChild>
                <Button variant="outline">{label(side)}</Button>
              </TooltipTrigger>
              <TooltipContent side={side}>
                <p>{`Add to library (${side})`}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
        <div className="ml-40 flex gap-10">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline">Align start</Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="start" sideOffset={12}>
              <p>Aligned to the start, 12px away</p>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline">Align end</Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="end">
              <p>Aligned to the end</p>
            </TooltipContent>
          </Tooltip>
        </div>
        <div className="ml-40 flex gap-10">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" className={stateClass}>Slow exit</Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="duration-500">
              <p>Fades out over 500ms</p>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" className={stateClass}>State</Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p>Trigger border shows the state</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  )
}
