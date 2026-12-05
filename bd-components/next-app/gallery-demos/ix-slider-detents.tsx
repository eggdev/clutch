"use client"
import { useState } from "react"
import { SliderDetents } from "@/components/ui/ix-slider-detents"

export default function Demo() {
  const [volume, setVolume] = useState(50)
  const [budget, setBudget] = useState(1800)
  return (
    <div className="flex w-[480px] flex-col gap-8">
      <SliderDetents
        label="Volume"
        value={volume}
        onValueChange={setVolume}
        detents={[
          { value: 0, label: "Mute" },
          { value: 50, label: "Half" },
          { value: 100, label: "Max" },
        ]}
        format={(v) => `${v}%`}
      />
      <SliderDetents
        label="Monthly budget"
        min={800}
        max={3200}
        step={50}
        value={budget}
        onValueChange={setBudget}
        detents={[1200, 1800, 2400]}
        format={(v) => `$${v.toLocaleString("en-US")}`}
      />
      <SliderDetents label="Locked" value={30} onValueChange={() => {}} disabled />
    </div>
  )
}
