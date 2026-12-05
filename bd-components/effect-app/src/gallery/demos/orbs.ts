import {
  HELIX_VARIANTS,
  LATTICE_VARIANTS,
  LENS_VARIANTS,
  MORPH_VARIANTS,
  Orb,
  RING_VARIANTS
} from "@/components/ui/orbs"
import { stateless } from "../demo.ts"

const families = [
  ["Lattice", LATTICE_VARIANTS],
  ["Lens", LENS_VARIANTS],
  ["Ring", RING_VARIANTS],
  ["Helix", HELIX_VARIANTS],
  ["Morph", MORPH_VARIANTS]
] as const

export default stateless("OrbsDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    families.map(([name, variants]) =>
      h.div.key(name).class("flex items-center gap-4").children(
        h.span.class("w-16 text-xs text-muted-foreground").children(name),
        variants.map((variant) => h.span.key(variant).class("text-foreground").children(Orb(h, { variant, size: 28 })))
      )
    ),
    h.div.key("sizes").class("flex items-center gap-4 text-foreground").children(
      h.span.class("w-16 text-xs text-muted-foreground").children("Sizes"),
      Orb(h, { variant: "S4" }),
      Orb(h, { variant: "B4", size: 40 }),
      Orb(h, { variant: "C3", size: 56 })
    ),
    h.div.key("pills").class("flex items-center gap-4 text-foreground").children(
      h.span.class("w-16 text-xs text-muted-foreground").children("Pills"),
      Orb(h, { variant: "B2", label: "Searching the web…", pill: true }),
      Orb(h, { variant: "G3", pill: true }),
      Orb(h, { variant: "M5", pill: true, className: "opacity-80" })
    )
  )
)
