"use client"
import { IconButton } from "@/components/ui/icon-button"
import { Plus, X } from "lucide-react"

export default function Demo() {
  const variants = ["default", "secondary", "outline", "ghost", "destructive"] as const
  const sizes = ["xs", "sm", "default", "lg", "xl"] as const
  return (
    <div className="flex flex-col gap-4">
      {variants.map((variant) => (
        <div key={variant} className="flex items-center gap-3">
          {sizes.map((size) => (
            <IconButton key={size} variant={variant} size={size} aria-label={`${variant} ${size}`}>
              <Plus className="size-4" />
            </IconButton>
          ))}
        </div>
      ))}
      <div className="flex items-center gap-3">
        <IconButton variant="outline" corners="circle" aria-label="Close">
          <X className="size-4" />
        </IconButton>
        <IconButton variant="secondary" corners="circle" size="lg" aria-label="Add">
          <Plus className="size-5" />
        </IconButton>
        <IconButton variant="default" asChild aria-label="Add link">
          <a href="#add"><Plus className="size-4" /></a>
        </IconButton>
        <IconButton variant="ghost" disabled aria-label="Disabled">
          <X className="size-4" />
        </IconButton>
      </div>
    </div>
  )
}
