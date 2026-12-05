import { ColorPalette, ColorSwatch } from "@/components/ui/color-swatch"
import { stateless } from "../demo.ts"

const palette = [
  { color: "#5e6ad2", label: "Primary" },
  { color: "#26b5ce", label: "Info" },
  { color: "#4cb782", label: "Success" },
  { color: "#f2994a", label: "Warning" },
  { color: "#eb5757", label: "Destructive" }
]

export default stateless("ColorSwatchDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    ColorPalette(h, { colors: palette, showHex: true }),
    h.div.class("flex items-end gap-4").children(
      ColorSwatch(h, { color: "#5e6ad2", size: "sm" }),
      ColorSwatch(h, { color: "#5e6ad2", size: "md", label: "Medium" }),
      ColorSwatch(h, { color: "#5e6ad2", size: "lg", label: "Large", showHex: true }),
      ColorSwatch(h, { color: "oklch(0.7 0.15 150)", size: "lg", showHex: true })
    )
  )
)
