import { Badge } from "@/components/ui/badge"
import { stateless } from "../demo.ts"

const variants = [
  "default", "primary", "secondary", "destructive", "error", "info", "destructive-light",
  "success", "success-light", "warning", "warning-light", "outline"
] as const

export default stateless("BadgeDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    h.div.class("flex flex-wrap gap-2").children(
      variants.map((variant) => Badge(h, { variant }).key(variant).children(variant))
    ),
    h.div.class("flex items-center gap-2").children(
      Badge(h, { size: "sm", variant: "primary" }).key("sm").children("Small"),
      Badge(h, { size: "default", variant: "primary" }).key("default").children("Default"),
      Badge(h, { size: "lg", variant: "primary" }).key("lg").children("Large")
    )
  )
)
