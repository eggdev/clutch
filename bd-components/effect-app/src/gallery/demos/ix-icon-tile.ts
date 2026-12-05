import { IconTile } from "@/components/ui/ix-icon-tile"
import { Icon, Search, Star } from "@/lib/icons"
import { stateless } from "../demo.ts"

const variants = ["outline", "elevated", "soft", "solid", "frame"] as const
const sizes = ["xs", "sm", "default", "lg", "xl"] as const

export default stateless("IxIconTileDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    variants.map((variant) =>
      h.div.key(variant).class("flex items-center gap-4").children(
        sizes.map((size) =>
          IconTile(h, { variant, size }).key(size).children(Icon(h, Star))
        ),
        IconTile(h, { variant, radius: "full" }).key("full").children(Icon(h, Search)),
        IconTile(h, { variant, className: "text-destructive" }).key("tinted").children(Icon(h, Star))
      )
    ),
    h.div.class("flex items-center gap-4").children(
      IconTile(h, { variant: "soft", size: "lg", element: h.a.attr("href", "#docs") }).children(Icon(h, Search))
    )
  )
)
