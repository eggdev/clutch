"use client"
import { Popover } from "@/components/ui/ix-popover"

export default function Demo() {
  return (
    <div className="flex w-[640px] flex-col gap-10">
      <div className="flex flex-wrap items-center gap-3">
        <Popover label="Unit details" trigger="Unit 204">
          <div className="flex w-56 flex-col gap-2 text-[0.8125rem]">
            <p className="font-medium text-foreground">Unit 204</p>
            <p className="text-muted-foreground">Two bedrooms, 940 sq ft, available August 1.</p>
            <button className="rounded-md border border-border px-2.5 py-1 text-left text-xs" type="button">
              Save to shortlist
            </button>
          </div>
        </Popover>
        <Popover label="Parking" side="top" align="start" trigger="Parking flips below">
          <p className="w-48 text-[0.8125rem] text-muted-foreground">
            This opens above its trigger when there is room, and below when there is not.
          </p>
        </Popover>
        <Popover label="Pets" side="right" align="start" trigger="Pets (right)">
          <p className="w-44 text-[0.8125rem] text-muted-foreground">Cats and dogs under 50 lbs are welcome.</p>
        </Popover>
        <Popover label="Hours" side="left" align="end" trigger="Hours (left)" defaultOpen>
          <p className="w-40 text-[0.8125rem] text-muted-foreground">Open daily, 10am to 5pm.</p>
        </Popover>
      </div>
      <p className="text-sm text-muted-foreground">Press Escape or click away to dismiss a popover.</p>
    </div>
  )
}
