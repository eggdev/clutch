"use client"
import * as React from "react"
import { CheckboxGroup } from "@/components/ui/checkbox-group"

export default function Demo() {
  const [fruit, setFruit] = React.useState<string[]>(["banana", "cherry"])
  const [days, setDays] = React.useState<string[]>([])
  const [channels, setChannels] = React.useState<string[]>(["email"])
  return (
    <div className="flex flex-col gap-8">
      <CheckboxGroup
        aria-label="Fruit"
        name="fruit"
        value={fruit}
        onValueChange={setFruit}
        options={[
          { value: "apple", label: "Apple", description: "Crisp and sweet" },
          { value: "banana", label: "Banana", description: "Rich in potassium" },
          { value: "cherry", label: "Cherry" },
          { value: "durian", label: "Durian", description: "Not available", disabled: true },
        ]}
      />
      <CheckboxGroup
        aria-label="Days"
        orientation="horizontal"
        value={days}
        onValueChange={setDays}
        options={[
          { value: "mon", label: "Mon" },
          { value: "tue", label: "Tue" },
          { value: "wed", label: "Wed" },
        ]}
      />
      {/* Labels and descriptions take any content, as the original's ReactNode. */}
      <CheckboxGroup
        aria-label="Channels"
        value={channels}
        onValueChange={setChannels}
        options={[
          {
            value: "email",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                Email
              </span>
            ),
            description: (
              <>
                Sent <em>daily</em> at <strong>8am</strong>
              </>
            ),
          },
          {
            value: "push",
            label: (
              <>
                Push <code className="text-xs">beta</code>
              </>
            ),
            description: <span className="underline">Needs the app</span>,
          },
          { value: "sms", label: "SMS", description: "" },
        ]}
      />
      <p className="text-sm text-muted-foreground">{`Selected: ${fruit.join(", ") || "none"}`}</p>
      <p className="text-sm text-muted-foreground">{`Channels: ${channels.join(", ") || "none"}`}</p>
    </div>
  )
}
