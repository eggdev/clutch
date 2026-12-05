import { SnapCarousel } from "@/components/ui/ix-snap-carousel"
import { stateless } from "../demo.ts"

const units = [
  { name: "Studio", detail: "420 sq ft, north light" },
  { name: "One bedroom", detail: "640 sq ft, balcony" },
  { name: "Two bedroom", detail: "910 sq ft, corner unit" },
  { name: "Penthouse", detail: "1,320 sq ft, terrace" }
]

export default stateless("IxSnapCarouselDemo", (h) => {
  const slide = ({ name, detail }: { name: string; detail: string }) =>
    h.div.class("flex h-32 flex-col justify-end rounded-lg border border-border bg-card p-4 text-card-foreground").children(
      h.span.class("text-sm font-medium").children(name),
      h.span.class("text-xs text-muted-foreground").children(detail)
    )
  return h.div.class("flex w-[420px] flex-col gap-8").children(
    SnapCarousel(h, { key: "plain", label: "Floor plans", slides: units.map(slide) }),
    SnapCarousel(h, { key: "peek", label: "Floor plans, peeking", peek: 28, defaultIndex: 1, slides: units.map(slide) })
  )
})
