import { SwipeDeck } from "@/components/ui/ix-swipe-deck"
import { stateless } from "../demo.ts"

const applicants = [
  { id: "a", name: "Maple Court", note: "2 bed, 1,020 sq ft, courtyard view" },
  { id: "b", name: "Harbor Lofts", note: "1 bed, 740 sq ft, waterfront" },
  { id: "c", name: "Juniper Row", note: "Studio, 480 sq ft, rooftop access" },
  { id: "d", name: "Cedar Flats", note: "3 bed, 1,340 sq ft, garden level" },
  { id: "e", name: "Birch Terrace", note: "2 bed, 960 sq ft, corner unit" }
]

export default stateless("IxSwipeDeckDemo", (h) =>
  h.div.class("w-[420px]").children(
    SwipeDeck(h, {
      key: "deck",
      items: applicants,
      itemKey: (item) => item.id,
      itemLabel: (item) => item.name,
      label: "Listings to review",
      children: (item) =>
        h.div.class("flex h-full flex-col justify-end p-4").children(
          h.span.class("text-sm font-medium").children(item.name),
          h.span.class("text-xs text-muted-foreground").children(item.note)
        )
    })
  )
)
