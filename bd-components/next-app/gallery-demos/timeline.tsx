"use client"
import { Timeline } from "@/components/ui/timeline"
import { Check, Upload } from "lucide-react"

export default function Demo() {
  return (
    <div className="w-[420px]">
      <Timeline
        items={[
          { title: "Order placed", date: "9:00 AM", description: "Your order was received.", variant: "success" },
          { title: "Upload started", date: "9:12 AM", icon: <Upload /> },
          { title: "Review needed", date: "9:40 AM", description: "A field is missing.", variant: "warning" },
          { title: "Rejected", description: "The file could not be read.", variant: "destructive" },
          { title: "Approved", date: "Today", icon: <Check /> },
        ]}
      />
    </div>
  )
}
