"use client"
import { TextReveal } from "@/components/ui/ix-text-reveal"

export default function Demo() {
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <div id="words" tabIndex={0} className="h-32 overflow-y-auto rounded-md border border-border p-3">
        <div className="h-48" />
        <p className="text-lg font-medium">
          <TextReveal text="A calm, well lit lobby greets every visitor at the door." />
        </p>
        <div className="h-24" />
      </div>
      <div id="chars" tabIndex={0} className="h-32 overflow-y-auto rounded-md border border-border p-3">
        <div className="h-48" />
        <p className="text-lg font-medium">
          <TextReveal text="Quiet hours begin at ten" by="character" stagger={0.04} />
        </p>
        <div className="h-24" />
      </div>
    </div>
  )
}
