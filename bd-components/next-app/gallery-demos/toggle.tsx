"use client"
import * as React from "react"
import { Toggle } from "@/components/ui/toggle"

export default function Demo() {
  const [pressed, setPressed] = React.useState(false)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Toggle aria-label="Toggle bold">Bold</Toggle>
        <Toggle aria-label="Toggle italic" variant="outline">Italic</Toggle>
        <Toggle aria-label="Toggle small" size="sm" defaultPressed>Small</Toggle>
        <Toggle aria-label="Toggle large" size="lg">Large</Toggle>
        <Toggle aria-label="Toggle disabled" disabled>Disabled</Toggle>
      </div>
      <div className="flex items-center gap-3">
        <Toggle aria-label="Toggle controlled" variant="outline" pressed={pressed} onPressedChange={setPressed}>
          {`Controlled: ${pressed ? "on" : "off"}`}
        </Toggle>
      </div>
    </div>
  )
}
