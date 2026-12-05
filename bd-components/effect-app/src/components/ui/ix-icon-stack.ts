import type { Html } from "effect/ui/html"
import type { View } from "effect/ui"

import { cn } from "@/lib/utils"

const LAYER_EDGE =
  "M42.2538 2.046C41.4408 1.6325 40.3965 1.6677 39.2612 2.2424L7.9616 18.1934C5.3895 19.5039 3.301 23.1064 3.301 26.2322V64.3226C3.301 66.0677 3.9458 67.2943 4.962 67.8199L1.8363 66.229C0.8201 65.7104 0.1753 64.4771 0.1753 62.732V24.6412C0.1753 21.5085 2.2638 17.913 4.8359 16.6024L36.1355 0.6515C37.2778 0.0698 38.322 0.0416 39.128 0.4551L42.2538 2.046Z"
const LAYER_FACE =
  "M42.2545 2.0456C43.2707 2.5643 43.9155 3.7979 43.9155 5.543V43.6337C43.9155 46.7665 41.827 50.3616 39.2549 51.6722L7.9554 67.6235C6.813 68.2052 5.7687 68.2331 4.9628 67.8196C3.9465 67.301 3.3018 66.0673 3.3018 64.3222V26.2318C3.3018 23.0991 5.3903 19.5036 7.9624 18.193L39.2619 2.2421C40.4043 1.6604 41.4486 1.6321 42.2545 2.0456Z"

const layer = <M>(h: Html.H<M>, key: string, options: { active?: boolean; opacity: number; x?: number; y?: number }) => {
  const { active = false, opacity, x = 0, y = 0 } = options
  const stroke = active ? 0.3 : 0.2
  const path = (d: string) =>
    h.path.attrs({
      "data-slot": "icon-stack-layer",
      d,
      class: "fill-background",
      stroke: "currentColor",
      "stroke-opacity": String(stroke),
      "stroke-width": "0.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    })
  return h.g
    .key(key)
    .attrs({ opacity: String(opacity), transform: `translate(${x} ${y})` })
    .children(path(LAYER_EDGE).key("edge"), path(LAYER_FACE).key("face"))
}

export interface IconStackOptions<M, C extends View.Content<M, any>> {
  readonly className?: string | undefined
  /** The icon on the front card; leave it out for the bare stack. */
  readonly children?: C | undefined
}

/**
 * Three stacked isometric cards that frame an icon, for an empty state or an
 * onboarding step. The children are skewed onto the front card, so a plain
 * icon reads as printed on it.
 */
export const IconStack = <M, C extends View.Content<M, any> = never>(
  h: Html.H<M>,
  options: IconStackOptions<M, C> = {}
) => {
  const { className, children } = options
  return h.div
    .attrs({
      "data-slot": "icon-stack",
      class: cn("relative h-20 w-18 text-foreground", className)
    })
    .children(
      h.svg
        .attrs({
          "aria-hidden": "true",
          viewBox: "0 0 72 81",
          fill: "none",
          class: "size-full overflow-visible"
        })
        .children(
          h.ellipse.attrs({
            cx: "36",
            cy: "76",
            rx: "30",
            ry: "7",
            fill: "currentColor",
            "fill-opacity": "0.055",
            class: "blur-xs"
          }),
          layer(h, "back", { opacity: 0.4 }),
          layer(h, "mid", { opacity: 0.6, x: 13.65, y: 6.04 }),
          layer(h, "front", { opacity: 0.8, x: 27.32, y: 12.08, active: true })
        ),
      children
        ? h.div
          .attrs({
            "data-slot": "icon-stack-content",
            class:
              "pointer-events-none absolute top-[58%] left-[71%] flex -translate-x-1/2 -translate-y-1/2 scale-x-90 -skew-y-26 items-center justify-center text-muted-foreground"
          })
          .children(children as any)
        : null
    )
}
