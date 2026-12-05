import type { AnyH } from "../chart-context"
import { flat } from "../chart-keys"

export interface PatternProps {
  /** Unique id of the pattern element. */
  id: string
  /** Width of the pattern. */
  width: number
  /** Height of the pattern. */
  height: number
  /** Children of the pattern element. */
  children: unknown
}

/** `<defs><pattern>`: the visx `Pattern` wrapper. */
export function Pattern(h: AnyH, { id, width, height, children }: PatternProps) {
  return h.defs.children(
    h.pattern
      .attrs({ height: String(height), id, patternUnits: "userSpaceOnUse", width: String(width) })
      .children(flat(children))
  )
}
