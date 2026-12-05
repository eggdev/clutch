"use client"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const field = "col-span-2 h-8 rounded-md border border-border bg-secondary px-3 text-sm"

export default function Demo() {
  return (
    <div className="flex flex-col gap-24">
      <div className="ml-80 flex gap-4">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Open popover</Button>
          </PopoverTrigger>
          <PopoverContent>
            <div className="grid gap-4">
              <div className="space-y-2">
                <h4 className="font-medium leading-none">Dimensions</h4>
                <p className="text-sm text-muted-foreground">Set the dimensions for the layer.</p>
              </div>
              <div className="grid gap-2">
                <div className="grid grid-cols-3 items-center gap-4">
                  <label htmlFor="width" className="text-sm">Width</label>
                  <input id="width" defaultValue="100%" className={field} />
                </div>
                <div className="grid grid-cols-3 items-center gap-4">
                  <label htmlFor="height" className="text-sm">Height</label>
                  <input id="height" defaultValue="25px" className={field} />
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Right end</Button>
          </PopoverTrigger>
          <PopoverContent side="right" align="end" className="w-56">
            <p className="text-sm">Placed to the right, aligned to the end.</p>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Left</Button>
          </PopoverTrigger>
          <PopoverContent side="left" className="w-56">
            <p className="text-sm">Placed to the left, centered.</p>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Top flips</Button>
          </PopoverTrigger>
          <PopoverContent side="top" className="w-56">
            <p className="text-sm">Wants the top, flips to the bottom.</p>
          </PopoverContent>
        </Popover>
      </div>
      <div className="ml-80 flex gap-4">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Top start</Button>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" className="w-56">
            <p className="text-sm">Placed on the top, aligned to the start.</p>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Bottom end</Button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={12} className="w-56">
            <p className="text-sm">Aligned to the end, 12px away.</p>
          </PopoverContent>
        </Popover>
      </div>
      <Button variant="secondary" className="w-fit">Outside</Button>
    </div>
  )
}
