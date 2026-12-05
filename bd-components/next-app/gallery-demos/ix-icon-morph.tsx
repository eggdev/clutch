"use client"
import { IconMorph } from "@/components/ui/ix-icon-morph"

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <IconMorph preset="menu-close" />
        <IconMorph preset="play-pause" semantics="pressed" />
        <IconMorph preset="plus-minus" />
        <IconMorph preset="check-close" />
      </div>
      <div className="flex items-center gap-4">
        <IconMorph preset="menu-close" showLabel semantics="expanded" />
        <IconMorph preset="play-pause" showLabel defaultActive />
        <IconMorph preset="plus-minus" disabled />
      </div>
    </div>
  )
}
