import { AvatarGroup } from "@/components/ui/avatar-group"
import { stateless } from "../demo.ts"

const picture = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%235e6ad2'/%3E%3C/svg%3E"
const broken = "data:text/plain,not-an-image"

const items = [
  { src: picture, alt: "Ada Lovelace", fallback: "AL" },
  { fallback: "GH" },
  { src: broken, alt: "Grace Hopper", fallback: "GH" },
  { fallback: "BE" },
  { fallback: "JD" },
  { fallback: "KL" },
  { fallback: "MN" }
]

export default stateless("AvatarGroupDemo", (h) =>
  h.div.class("flex flex-col items-start gap-4").children(
    AvatarGroup(h, { key: "sm", items, size: "sm" }),
    AvatarGroup(h, { key: "md", items, size: "md" }),
    AvatarGroup(h, { key: "lg", items, size: "lg", max: 3 })
  )
)
