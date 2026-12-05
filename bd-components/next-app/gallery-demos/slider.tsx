"use client"
import * as React from "react"
import { Slider } from "@/components/ui/slider"

export default function Demo() {
  const [value, setValue] = React.useState([40])
  const [range, setRange] = React.useState([25, 75])
  const [committed, setCommitted] = React.useState("none")
  return (
    <div className="flex w-[360px] flex-col gap-8">
      <Slider defaultValue={[50]} max={100} step={1} aria-label="Volume" />
      <Slider defaultValue={[20]} max={100} step={5} aria-label="Stepped" />
      <Slider defaultValue={[30]} max={100} step={1} disabled aria-label="Disabled" />
      <div className="flex flex-col gap-2">
        <Slider value={value} onValueChange={setValue} max={100} step={10} aria-label="Controlled" />
        <p className="text-sm text-muted-foreground">{`Value: ${value[0]}`}</p>
      </div>
      <div className="flex flex-col gap-2">
        <Slider
          value={range}
          onValueChange={setRange}
          onValueCommit={(v) => setCommitted(v.join(","))}
          max={100}
          step={5}
          minStepsBetweenThumbs={2}
          aria-label="Range"
        />
        <p className="text-sm text-muted-foreground">{`Range: ${range.join(", ")} (committed ${committed})`}</p>
      </div>
      <Slider defaultValue={[10, 50, 90]} max={100} step={1} aria-label="Three" />
      <Slider defaultValue={[30, 60]} max={100} step={10} preserveThumbOrder aria-label="Preserve" />
      <Slider defaultValue={[30]} max={100} step={1} dir="rtl" aria-label="Rtl" />
      <Slider defaultValue={[30]} max={100} step={1} inverted aria-label="Inverted" />
      <Slider defaultValue={[30]} max={100} step={1} dir="rtl" inverted aria-label="Rtl inverted" />
      <div className="flex gap-8">
        <Slider defaultValue={[40]} max={100} step={1} orientation="vertical" className="h-32 w-2 flex-col" aria-label="Vertical" />
        <Slider defaultValue={[40]} max={100} step={1} orientation="vertical" inverted className="h-32 w-2 flex-col" aria-label="Vertical inverted" />
      </div>
      <form className="flex flex-col gap-2">
        <Slider defaultValue={[20, 80]} max={100} step={1} name="budget" aria-label="In form" />
      </form>
    </div>
  )
}
