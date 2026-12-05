import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Notification } from "@/components/ui/notification"
import { Activity, Check, Icon } from "@/lib/icons"

// The page keeps which notifications the user dismissed; the component only
// reports the click.
const Message = UiSchema.TaggedEnum({ Dismissed: { id: Schema.String } })

export default Html.component({
  name: "NotificationDemo",
  model: Schema.Struct({ dismissed: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ dismissed: [] }),
  update: {
    Dismissed: ($, { id }) => $.evolve({ dismissed: [...$.model.dismissed, id] })
  },
  view: (h, model) => {
    const gone = (id: string) => model.dismissed.includes(id)
    const dismiss = (id: string) => () => Message.Dismissed({ id })
    return h.div.class("flex w-[420px] flex-col gap-3").children(
      gone("payment")
        ? null
        : Notification(h, {
            icon: Icon(h, Check, { className: "size-4" }),
            title: "Payment received",
            description: "Your rent for March was processed.",
            variant: "success",
            unread: true,
            action: Button(h, { variant: "outline", size: "sm" }).children("View receipt"),
            onDismiss: dismiss("payment")
          }),
      gone("maintenance")
        ? null
        : Notification(h, {
            title: "Maintenance scheduled",
            description: "A technician will visit on Tuesday between 9 and 11.",
            onDismiss: dismiss("maintenance")
          }),
      gone("lease")
        ? null
        : Notification(h, {
            icon: Icon(h, Activity, { className: "size-4" }),
            title: "Lease renewal due",
            description: "Review the terms before the 30th.",
            variant: "warning",
            onDismiss: dismiss("lease")
          }),
      gone("sync")
        ? null
        : Notification(h, {
            title: "Failed to sync",
            description: "Try again from settings.",
            variant: "destructive",
            onDismiss: dismiss("sync")
          })
    )
  }
})
