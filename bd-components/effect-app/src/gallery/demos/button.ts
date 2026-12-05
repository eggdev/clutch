import { Button } from "@/components/ui/button"
import { stateless } from "../demo.ts"

export default stateless("ButtonDemo", (h) => {
  const variants = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const
  const sizes = ["sm", "default", "lg"] as const
  return h.div.class("flex flex-col gap-4").children(
    variants.map((variant) =>
      h.div.key(variant).class("flex items-center gap-3").children(
        sizes.map((size) => Button(h, { variant, size }).key(size).children(`${variant} ${size}`)),
        Button(h, { variant, size: "icon" }).attr("aria-label", "Add").children("+")
      )
    ),
    h.div.class("flex items-center gap-3").children(
      Button(h, { loading: true }).children("Saving"),
      Button(h, { disabled: true }).children("Disabled"),
      Button(h, { variant: "outline", element: h.a.attr("href", "#docs") }).children("Docs link"),
      Button(h, { className: "w-40" }).children("Custom width")
    )
  )
})
