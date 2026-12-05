"use client"
import { useState } from "react"
import { Dropdown } from "@/components/ui/ix-dropdown"

const plans = [
  { value: "studio", label: "Studio", hint: "450 sq ft" },
  { value: "one", label: "One bedroom", hint: "640 sq ft" },
  { value: "two", label: "Two bedroom", hint: "940 sq ft" },
  { value: "three", label: "Three bedroom", hint: "1,210 sq ft", disabled: true },
  { value: "loft", label: "Loft", hint: "780 sq ft" },
  { value: "penthouse", label: "Penthouse", hint: "1,800 sq ft" },
  { value: "townhome", label: "Townhome", hint: "1,400 sq ft" },
  { value: "garden", label: "Garden level", hint: "700 sq ft" },
  { value: "accessible", label: "Accessible unit", hint: "820 sq ft" },
]

const parking = [
  { value: "none", label: "No parking" },
  { value: "covered", label: "Covered space" },
  { value: "garage", label: "Garage" },
]

export default function Demo() {
  const [plan, setPlan] = useState("one")
  const [lastParking, setLastParking] = useState("none")
  return (
    <div className="flex w-[480px] flex-col gap-4">
      <div className="flex items-start gap-3">
        <Dropdown label="Floor plan" items={plans} value={plan} onChange={setPlan} />
        <Dropdown label="Parking" items={parking} defaultValue="covered" onChange={setLastParking} />
        <Dropdown label="Pets" items={parking} disabled />
      </div>
      <p className="text-sm text-muted-foreground">{`plan ${plan}, parking ${lastParking}`}</p>
      <Dropdown label="Amenities" items={[]} emptyLabel="No amenities listed" />
    </div>
  )
}
