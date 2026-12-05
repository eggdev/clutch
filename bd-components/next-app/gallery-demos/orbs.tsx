"use client"
import {
  HELIX_VARIANTS,
  LATTICE_VARIANTS,
  LENS_VARIANTS,
  MORPH_VARIANTS,
  Orb,
  RING_VARIANTS,
} from "@/components/ui/orbs"

const families = [
  ["Lattice", LATTICE_VARIANTS],
  ["Lens", LENS_VARIANTS],
  ["Ring", RING_VARIANTS],
  ["Helix", HELIX_VARIANTS],
  ["Morph", MORPH_VARIANTS],
] as const

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      {families.map(([name, variants]) => (
        <div key={name} className="flex items-center gap-4">
          <span className="w-16 text-xs text-muted-foreground">{name}</span>
          {variants.map((variant) => (
            <span key={variant} className="text-foreground">
              <Orb variant={variant} size={28} />
            </span>
          ))}
        </div>
      ))}
      <div className="flex items-center gap-4 text-foreground">
        <span className="w-16 text-xs text-muted-foreground">Sizes</span>
        <Orb variant="S4" />
        <Orb variant="B4" size={40} />
        <Orb variant="C3" size={56} />
      </div>
      <div className="flex items-center gap-4 text-foreground">
        <span className="w-16 text-xs text-muted-foreground">Pills</span>
        <Orb variant="B2" label="Searching the web…" pill />
        <Orb variant="G3" pill />
        <Orb variant="M5" pill className="opacity-80" />
      </div>
    </div>
  )
}
