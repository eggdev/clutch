import { AvatarStatus, StatusIndicator } from "@/components/ui/status-indicator"
import { stateless } from "../demo.ts"

export default stateless("StatusIndicatorDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    h.div.class("flex flex-wrap items-center gap-4").children(
      StatusIndicator(h, { status: "online", showLabel: true }).key("online"),
      StatusIndicator(h, { status: "offline", showLabel: true }).key("offline"),
      StatusIndicator(h, { status: "busy", showLabel: true }).key("busy"),
      StatusIndicator(h, { status: "away", showLabel: true }).key("away"),
      StatusIndicator(h, { status: "idle", showLabel: true }).key("idle")
    ),
    h.div.class("flex items-center gap-6").children(
      StatusIndicator(h, { status: "online", size: "sm" }).key("sm"),
      StatusIndicator(h, { status: "online", size: "md", pulse: true }).key("md"),
      StatusIndicator(h, { status: "online", size: "lg", pulse: true, showLabel: true }).key("lg")
    ),
    h.span.class("relative flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-medium").children(
      "AL",
      AvatarStatus(h, { status: "online" })
    )
  )
)
