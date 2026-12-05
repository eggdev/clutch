/**
 * `motionEl` for SVG elements that animate `opacity`.
 *
 * `motion/react` writes an SVG element's opacity as an inline style and as the
 * `opacity` attribute, so the two never disagree. Vanilla `animate` writes the
 * attribute only. `motionEl`'s first paint puts `opacity` in the inline style,
 * which then hides every attribute the mount writes, so an animated SVG
 * element keeps its first-paint opacity forever. `svgMotionEl` renders the
 * first-paint opacity as the attribute instead (constant for the life of the
 * element, so a re-render never overwrites what the mount writes).
 */
import { type MotionOptions, motion, targetStyle } from "@/lib/motion"

const finalOf = (value: unknown): unknown => (Array.isArray(value) ? value[value.length - 1] : value)
const firstOf = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value)

export const svgMotionEl = <
  B extends { style: (s: any) => any; attr: (...args: any[]) => any; onMount: (m: any) => any }
>(
  builder: B,
  options: MotionOptions
): B => {
  const first =
    options.initial === false || options.initial === undefined
      ? { target: options.animate, pick: finalOf }
      : { target: options.initial, pick: firstOf }
  const { opacity, ...rest } = (first.target ?? {}) as Record<string, unknown>
  const style = targetStyle(rest as never, first.pick)
  const withOpacity = opacity === undefined ? builder : builder.attr("opacity", String(first.pick(opacity)))
  return withOpacity.style(style).onMount(motion(options)) as B
}
