"use client"
import { ColorPalette, ColorSwatch } from "@/components/ui/color-swatch"

const palette = [
  { color: "#5e6ad2", label: "Primary" },
  { color: "#26b5ce", label: "Info" },
  { color: "#4cb782", label: "Success" },
  { color: "#f2994a", label: "Warning" },
  { color: "#eb5757", label: "Destructive" },
]

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <ColorPalette colors={palette} showHex />
      <div className="flex items-end gap-4">
        <ColorSwatch color="#5e6ad2" size="sm" />
        <ColorSwatch color="#5e6ad2" size="md" label="Medium" />
        <ColorSwatch color="#5e6ad2" size="lg" label="Large" showHex />
        <ColorSwatch color="oklch(0.7 0.15 150)" size="lg" showHex />
      </div>
    </div>
  )
}
