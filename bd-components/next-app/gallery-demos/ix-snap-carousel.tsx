"use client"
import { SnapCarousel } from "@/components/ui/ix-snap-carousel"

const units = [
  { name: "Studio", detail: "420 sq ft, north light" },
  { name: "One bedroom", detail: "640 sq ft, balcony" },
  { name: "Two bedroom", detail: "910 sq ft, corner unit" },
  { name: "Penthouse", detail: "1,320 sq ft, terrace" }
]

const Slide = ({ name, detail }: { name: string; detail: string }) => (
  <div className="flex h-32 flex-col justify-end rounded-lg border border-border bg-card p-4 text-card-foreground">
    <span className="text-sm font-medium">{name}</span>
    <span className="text-xs text-muted-foreground">{detail}</span>
  </div>
)

export default function Demo() {
  return (
    <div className="flex w-[420px] flex-col gap-8">
      <SnapCarousel label="Floor plans">
        {units.map((u) => (
          <Slide key={u.name} {...u} />
        ))}
      </SnapCarousel>
      <SnapCarousel label="Floor plans, peeking" peek={28} defaultIndex={1}>
        {units.map((u) => (
          <Slide key={u.name} {...u} />
        ))}
      </SnapCarousel>
    </div>
  )
}
