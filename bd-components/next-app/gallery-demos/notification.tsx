"use client"
import { useState } from "react"
import { Activity, Check } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Notification } from "@/components/ui/notification"

export default function Demo() {
  const [dismissed, setDismissed] = useState<string[]>([])
  const dismiss = (id: string) => () => setDismissed((list) => [...list, id])
  const gone = (id: string) => dismissed.includes(id)
  return (
    <div className="flex w-[420px] flex-col gap-3">
      {!gone("payment") && (
        <Notification
          icon={<Check className="size-4" />}
          title="Payment received"
          description="Your rent for March was processed."
          variant="success"
          unread
          action={<Button variant="outline" size="sm">View receipt</Button>}
          onDismiss={dismiss("payment")}
        />
      )}
      {!gone("maintenance") && (
        <Notification
          title="Maintenance scheduled"
          description="A technician will visit on Tuesday between 9 and 11."
          onDismiss={dismiss("maintenance")}
        />
      )}
      {!gone("lease") && (
        <Notification
          icon={<Activity className="size-4" />}
          title="Lease renewal due"
          description="Review the terms before the 30th."
          variant="warning"
          onDismiss={dismiss("lease")}
        />
      )}
      {!gone("sync") && (
        <Notification
          title="Failed to sync"
          description="Try again from settings."
          variant="destructive"
          onDismiss={dismiss("sync")}
        />
      )}
    </div>
  )
}
