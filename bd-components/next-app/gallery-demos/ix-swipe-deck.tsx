"use client"
import { SwipeDeck } from "@/components/ui/ix-swipe-deck"

const applicants = [
  { id: "a", name: "Maple Court", note: "2 bed, 1,020 sq ft, courtyard view" },
  { id: "b", name: "Harbor Lofts", note: "1 bed, 740 sq ft, waterfront" },
  { id: "c", name: "Juniper Row", note: "Studio, 480 sq ft, rooftop access" },
  { id: "d", name: "Cedar Flats", note: "3 bed, 1,340 sq ft, garden level" },
  { id: "e", name: "Birch Terrace", note: "2 bed, 960 sq ft, corner unit" }
]

export default function Demo() {
  return (
    <div className="w-[420px]">
      <SwipeDeck
        items={applicants}
        itemKey={(item) => item.id}
        itemLabel={(item) => item.name}
        label="Listings to review"
      >
        {(item) => (
          <div className="flex h-full flex-col justify-end p-4">
            <span className="text-sm font-medium">{item.name}</span>
            <span className="text-xs text-muted-foreground">{item.note}</span>
          </div>
        )}
      </SwipeDeck>
    </div>
  )
}
