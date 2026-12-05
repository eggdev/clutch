"use client"
import * as React from "react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export default function Demo() {
  const [value, setValue] = React.useState<string>("week")
  return (
    <div className="flex flex-col gap-6">
      <ToggleGroup type="single" defaultValue="center" aria-label="Alignment">
        <ToggleGroupItem value="left">Left</ToggleGroupItem>
        <ToggleGroupItem value="center">Center</ToggleGroupItem>
        <ToggleGroupItem value="right">Right</ToggleGroupItem>
      </ToggleGroup>
      <ToggleGroup type="multiple" defaultValue={["bold"]} aria-label="Formatting" className="w-fit">
        <ToggleGroupItem value="bold">Bold</ToggleGroupItem>
        <ToggleGroupItem value="italic">Italic</ToggleGroupItem>
        <ToggleGroupItem value="underline" disabled>Underline</ToggleGroupItem>
      </ToggleGroup>
      <ToggleGroup
        type="single"
        value={value}
        onValueChange={(next) => next && setValue(next as string)}
        spacing="0"
        className="w-fit"
        aria-label="Range"
      >
        <ToggleGroupItem value="day">Day</ToggleGroupItem>
        <ToggleGroupItem value="week">Week</ToggleGroupItem>
        <ToggleGroupItem value="month">Month</ToggleGroupItem>
      </ToggleGroup>
      <p className="text-sm text-muted-foreground">{`Range: ${value}`}</p>
    </div>
  )
}
