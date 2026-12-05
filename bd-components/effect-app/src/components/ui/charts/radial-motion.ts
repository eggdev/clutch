/**
 * Private helpers shared by the pie, ring, radar, sunburst, gauge and funnel
 * ports: first-paint anchors, the arc generator the charts draw with, and the
 * motion/react `animate` semantics of an element (`initial={false}` plus an
 * `animate` target and a transition per value).
 */
import { arc as d3Arc } from "d3-shape"
import { animate, type AnimationPlaybackControls } from "motion"

// -----------------------------------------------------------------------------
// Anchors
// -----------------------------------------------------------------------------

const anchors = new Map<string, unknown>()

/**
 * The value `make` returned the first time `id` was rendered. A mount animates
 * the attributes and styles of its element, and the renderer rewrites whatever
 * the view emits: a view that changes per render would overwrite the animated
 * value. Emit the anchor instead (the first-paint value, constant for the life
 * of the element). Put everything that tells two elements apart (the chart's
 * id, the slice index, the epoch) in `id`.
 */
export const anchor = <T>(id: string, make: () => T): T => {
  if (anchors.has(id)) return anchors.get(id) as T
  const value = make()
  anchors.set(id, value)
  return value
}

// -----------------------------------------------------------------------------
// Geometry
// -----------------------------------------------------------------------------

/**
 * `@visx/shape` `arc({ innerRadius, outerRadius, cornerRadius, padAngle })`
 * called with `{ startAngle, endAngle }`: d3's arc with the same settings.
 */
export function arcPathD(
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number,
  cornerRadius = 0,
  padAngle?: number
): string {
  const generator = d3Arc<unknown>().innerRadius(innerRadius).outerRadius(outerRadius).cornerRadius(cornerRadius)
  if (padAngle !== undefined) generator.padAngle(padAngle)
  return generator({ startAngle, endAngle } as never) || ""
}

// -----------------------------------------------------------------------------
// motion/react `animate` semantics
// -----------------------------------------------------------------------------

export type MotionTarget = Readonly<Record<string, number | string>>
export type MotionTransitions = Readonly<Record<string, unknown>>

/**
 * Drives an element like `<motion.x initial={false} animate={target} transition={transition} />`:
 * the first target is written at once, a later target animates the values that
 * changed from where they are, with the transition of that value.
 */
export class MotionTargets {
  private readonly controls = new Map<string, AnimationPlaybackControls>()
  private target: Record<string, number | string> = {}

  /**
   * `styleOpacity`: the element's `opacity` lives in its inline style (motion/react
   * writes the style of the elements it renders, while vanilla `animate` writes an
   * SVG element's `opacity` as an attribute, which an inline style would hide), so
   * `jump` and `to` write the style.
   */
  constructor(
    private readonly node: Element,
    private readonly options: { readonly styleOpacity?: boolean } = {}
  ) {}

  /** Writes `target` without animating (the first render with `initial={false}`). */
  jump(target: MotionTarget): void {
    this.target = { ...this.target, ...target }
    const { opacity, ...rest } = target
    if (this.options.styleOpacity && opacity !== undefined) {
      this.controls.get("opacity")?.stop()
      ;(this.node as SVGElement).style.opacity = String(opacity)
      if (Object.keys(rest).length > 0) animate(this.node, rest as never, { duration: 0 } as never)
      return
    }
    animate(this.node, target as never, { duration: 0 } as never)
  }

  /** Records `target` as the current one without writing it (the element was painted with it). */
  seed(target: MotionTarget): void {
    this.target = { ...this.target, ...target }
  }

  /** Animates the keys of `target` that differ from the last target. */
  to(target: MotionTarget, transitions: MotionTransitions): void {
    for (const [key, value] of Object.entries(target)) {
      if (this.target[key] === value) continue
      this.target[key] = value
      this.controls.get(key)?.stop()
      const own = (transitions[key] ?? transitions.default ?? transitions) as never
      if (key === "opacity" && this.options.styleOpacity) {
        const element = this.node as SVGElement
        const from = Number.parseFloat(getComputedStyle(element).opacity)
        this.controls.set(
          key,
          animate(Number.isFinite(from) ? from : 1, value as number, {
            ...(own as object),
            onUpdate: (v: number) => (element.style.opacity = String(v))
          } as never)
        )
        continue
      }
      this.controls.set(key, animate(this.node, { [key]: value } as never, own))
    }
  }

  /** Forgets the last target of `key`, so the next `to` animates it. */
  stop(): void {
    for (const control of this.controls.values()) control.stop()
    this.controls.clear()
  }
}

/** Common spring of the hover effects (`stiffness: 400, damping: 25`). */
export const HOVER_SPRING = { type: "spring", stiffness: 400, damping: 25 } as const
