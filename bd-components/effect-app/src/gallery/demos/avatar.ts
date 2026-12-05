import { Avatar } from "@/components/ui/avatar"
import { stateless } from "../demo.ts"

// A data URL that decodes to an image, and one that does not: no network.
const picture = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%235e6ad2'/%3E%3C/svg%3E"
const broken = "data:text/plain,not-an-image"

export default stateless("AvatarDemo", (h) =>
  h.div.class("flex items-center gap-4").children(
    Avatar(h, {
      key: "loaded",
      src: picture,
      view: (a) => a.root().children(a.image({ alt: "Ada Lovelace" }), a.fallback()?.children("AL"))
    }),
    Avatar(h, {
      key: "broken",
      src: broken,
      view: (a) => a.root().children(a.image({ alt: "Grace Hopper" }), a.fallback()?.children("GH"))
    }),
    Avatar(h, {
      key: "none",
      view: (a) => a.root({ className: "h-12 w-12" }).children(a.fallback({ className: "text-base" })?.children("BE"))
    })
  )
)
