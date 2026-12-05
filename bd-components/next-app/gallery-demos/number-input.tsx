"use client"
import { useState } from "react"
import { NumberInput } from "@/components/ui/number-input"

export default function Demo() {
  const [quantity, setQuantity] = useState(2)
  return (
    <div className="flex w-[240px] flex-col gap-4">
      <NumberInput value={quantity} min={0} max={10} onChange={setQuantity} />
      <NumberInput value={5} disabled />
    </div>
  )
}
