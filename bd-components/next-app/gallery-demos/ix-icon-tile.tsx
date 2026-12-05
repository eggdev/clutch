"use client"
import { Search, Star } from "lucide-react"
import { IconTile } from "@/components/ui/ix-icon-tile"

const variants = ["outline", "elevated", "soft", "solid", "frame"] as const
const sizes = ["xs", "sm", "default", "lg", "xl"] as const

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      {variants.map((variant) => (
        <div key={variant} className="flex items-center gap-4">
          {sizes.map((size) => (
            <IconTile key={size} variant={variant} size={size}>
              <Star />
            </IconTile>
          ))}
          <IconTile variant={variant} radius="full">
            <Search />
          </IconTile>
          <IconTile variant={variant} className="text-destructive">
            <Star />
          </IconTile>
        </div>
      ))}
      <div className="flex items-center gap-4">
        <IconTile variant="soft" size="lg" render={<a href="#docs" />}>
          <Search />
        </IconTile>
      </div>
    </div>
  )
}
