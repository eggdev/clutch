"use client"
import { Textarea } from "@/components/ui/textarea"

export default function Demo() {
  return (
    <div className="flex flex-col gap-4 w-[420px]">
      <Textarea placeholder="Type your message here." rows={3} />
      <Textarea placeholder="Disabled notes" disabled />
      <Textarea className="min-h-[7rem]" aria-label="Notes" defaultValue="Ship the port before Friday." />
    </div>
  )
}
