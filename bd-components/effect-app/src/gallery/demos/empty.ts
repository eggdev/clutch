import { Button } from "@/components/ui/button"
import { Empty } from "@/components/ui/empty"
import { Icon, Search } from "@/lib/icons"
import { stateless } from "../demo.ts"

export default stateless("EmptyDemo", (h) =>
  h.div.class("w-[640px]").children(
    Empty(h, {
      icon: Icon(h, Search),
      title: "No results",
      description: "Try adjusting your search or filters.",
      action: Button(h, { variant: "outline", size: "sm" }).children("Clear filters")
    })
  )
)
