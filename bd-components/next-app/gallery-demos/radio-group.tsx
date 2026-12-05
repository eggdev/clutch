"use client"
import * as React from "react"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

export default function Demo() {
  const [plan, setPlan] = React.useState("pro")
  return (
    <div className="flex flex-col gap-8">
      <RadioGroup defaultValue="comfortable" aria-label="Density">
        <div className="flex items-center gap-2">
          <RadioGroupItem value="default" id="r1" />
          <label htmlFor="r1" className="text-sm">Default</label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="comfortable" id="r2" />
          <label htmlFor="r2" className="text-sm">Comfortable</label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="compact" id="r3" disabled />
          <label htmlFor="r3" className="text-sm">Compact (disabled)</label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="spacious" id="r4" />
          <label htmlFor="r4" className="text-sm">Spacious</label>
        </div>
      </RadioGroup>
      <RadioGroup value={plan} onValueChange={setPlan} aria-label="Plan" className="grid-cols-3 gap-4">
        <div className="flex items-center gap-2">
          <RadioGroupItem value="free" id="p1" />
          <label htmlFor="p1" className="text-sm">Free</label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="pro" id="p2" />
          <label htmlFor="p2" className="text-sm">Pro</label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="team" id="p3" />
          <label htmlFor="p3" className="text-sm">Team</label>
        </div>
      </RadioGroup>
      <p className="text-sm text-muted-foreground">{`Plan: ${plan}`}</p>
    </div>
  )
}
