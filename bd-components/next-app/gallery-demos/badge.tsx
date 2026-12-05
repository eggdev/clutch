"use client"
import { Badge } from "@/components/ui/badge"

const variants = [
  "default", "primary", "secondary", "destructive", "error", "info", "destructive-light",
  "success", "success-light", "warning", "warning-light", "outline"
] as const

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => (
          <Badge key={variant} variant={variant}>{variant}</Badge>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Badge size="sm" variant="primary">Small</Badge>
        <Badge size="default" variant="primary">Default</Badge>
        <Badge size="lg" variant="primary">Large</Badge>
      </div>
    </div>
  )
}
