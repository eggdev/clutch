import { Timeline } from "@/components/ui/timeline"
import { Check, Icon, Upload } from "@/lib/icons"
import { stateless } from "../demo.ts"

export default stateless("TimelineDemo", (h) =>
  h.div.class("w-[420px]").children(
    Timeline(h, {
      items: [
        { title: "Order placed", date: "9:00 AM", description: "Your order was received.", variant: "success" },
        { title: "Upload started", date: "9:12 AM", icon: Icon(h, Upload) },
        { title: "Review needed", date: "9:40 AM", description: "A field is missing.", variant: "warning" },
        { title: "Rejected", description: "The file could not be read.", variant: "destructive" },
        { title: "Approved", date: "Today", icon: Icon(h, Check) }
      ]
    })
  )
)
