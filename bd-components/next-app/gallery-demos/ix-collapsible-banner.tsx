"use client"
import { useState } from "react"
import { type BannerState, CollapsibleBanner } from "@/components/ui/ix-collapsible-banner"

export default function Demo() {
  const [state, setState] = useState<BannerState>("open")
  return (
    <div className="flex w-[480px] flex-col gap-4">
      <div className="flex items-center gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setState("open")}
          type="button"
        >
          Restore
        </button>
        <span className="text-sm text-muted-foreground">{`state ${state}`}</span>
      </div>
      <CollapsibleBanner
        title="Scheduled maintenance on Friday"
        description="Water service to the east building pauses from 9am to noon. Plan around it for showers and laundry."
        action={
          <button className="rounded-md border border-border px-2.5 py-1 text-xs" type="button">
            View schedule
          </button>
        }
        state={state}
        onStateChange={setState}
      />
      <CollapsibleBanner
        title="New guest parking policy"
        description="Guest passes are now issued at the front desk and last 24 hours."
        defaultState="folded"
      />
      <CollapsibleBanner title="Quiet hours start at 10pm" dismissible={false} />
    </div>
  )
}
