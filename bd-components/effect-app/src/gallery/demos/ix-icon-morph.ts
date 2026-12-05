import { IconMorph } from "@/components/ui/ix-icon-morph"
import { stateless } from "../demo.ts"

export default stateless("IxIconMorphDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    h.div.class("flex items-center gap-4").children(
      IconMorph(h, { key: "menu", preset: "menu-close" }),
      IconMorph(h, { key: "play", preset: "play-pause", semantics: "pressed" }),
      IconMorph(h, { key: "plus", preset: "plus-minus" }),
      IconMorph(h, { key: "check", preset: "check-close" })
    ),
    h.div.class("flex items-center gap-4").children(
      IconMorph(h, { key: "menu-label", preset: "menu-close", showLabel: true, semantics: "expanded" }),
      IconMorph(h, { key: "play-label", preset: "play-pause", showLabel: true, defaultActive: true }),
      IconMorph(h, { key: "disabled", preset: "plus-minus", disabled: true })
    )
  )
)
