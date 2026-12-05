"use client"
import { ContextCard, ContextCards } from "@/components/ui/context-cards"

export default function Demo() {
  return (
    <div className="flex w-[380px] flex-col gap-6">
      <ContextCards />
      <ContextCard title="Pricing note" chars={1250} source={{ kind: "PDF", name: "Pricing Policy.pdf" }}>
        Wholesale pricing is reviewed each quarter.
      </ContextCard>
    </div>
  )
}
