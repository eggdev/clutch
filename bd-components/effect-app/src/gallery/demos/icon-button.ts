import { IconButton } from "@/components/ui/icon-button"
import { Icon, Plus, X } from "@/lib/icons"
import { stateless } from "../demo.ts"

export default stateless("IconButtonDemo", (h) => {
  const variants = ["default", "secondary", "outline", "ghost", "destructive"] as const
  const sizes = ["xs", "sm", "default", "lg", "xl"] as const
  return h.div.class("flex flex-col gap-4").children(
    variants.map((variant) =>
      h.div.key(variant).class("flex items-center gap-3").children(
        sizes.map((size) =>
          IconButton(h, { variant, size }).key(size).attr("aria-label", `${variant} ${size}`).children(
            Icon(h, Plus, { className: "size-4" })
          )
        )
      )
    ),
    h.div.class("flex items-center gap-3").children(
      IconButton(h, { variant: "outline", corners: "circle" }).attr("aria-label", "Close").children(
        Icon(h, X, { className: "size-4" })
      ),
      IconButton(h, { variant: "secondary", corners: "circle", size: "lg" }).attr("aria-label", "Add").children(
        Icon(h, Plus, { className: "size-5" })
      ),
      IconButton(h, { variant: "default", element: h.a.attr("href", "#add") }).attr("aria-label", "Add link").children(
        Icon(h, Plus, { className: "size-4" })
      ),
      IconButton(h, { variant: "ghost" }).attr("aria-label", "Disabled").attr("disabled", "").children(
        Icon(h, X, { className: "size-4" })
      )
    )
  )
})
