import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { isBoolean } from "@/lib/better-design-guards"
import { motion, reducedMotion, firstStyle } from "@/lib/motion"
import { cn } from "@/lib/utils"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const INSTANT = { duration: 0 } as const

const NUMBER = /-?\d*\.?\d+/g
const CENTER = "12"

/** One icon state: the SVG paths drawn for it, and the label it announces. */
export type MorphGlyph = {
  d: readonly string[]
  rotate?: number | undefined
}

export type IconMorphMode = "stroke" | "fill"

export type IconMorphPreset = "menu-close" | "play-pause" | "plus-minus" | "check-close"

export type IconMorphSlot = {
  key: number
  d: string
  visible: boolean
}

export type IconMorphSemantics = "label" | "pressed" | "expanded"

/** The values `iconMorphPresets` maps its keys onto. */
interface IconmorphpresetsTable {
  [key: string]: { mode: IconMorphMode; labels: readonly string[]; glyphs: readonly MorphGlyph[] }
}

/** The built-in icon pairs, keyed by mode, that a caller can use without
 * supplying their own glyphs. */
export const iconMorphPresets: IconmorphpresetsTable = {
  "menu-close": {
    mode: "stroke",
    labels: ["Menu", "Close"],
    glyphs: [
      {
        rotate: 0,
        d: ["M 4 7 L 20 7", "M 4 12 L 20 12", "M 4 17 L 20 17"]
      },
      {
        rotate: 90,
        d: ["M 6.5 6.5 L 17.5 17.5", "M 12 12 L 12 12", "M 6.5 17.5 L 17.5 6.5"]
      }
    ]
  },
  "play-pause": {
    mode: "fill",
    labels: ["Play", "Pause"],
    glyphs: [
      {
        d: [
          "M 8 5 L 14 8.5 L 14 15.5 L 8 19 Z",
          "M 14 8.5 L 20 12 L 20 12 L 14 15.5 Z"
        ]
      },
      {
        d: [
          "M 8 5 L 11.5 5 L 11.5 19 L 8 19 Z",
          "M 15 5 L 18.5 5 L 18.5 19 L 15 19 Z"
        ]
      }
    ]
  },
  "plus-minus": {
    mode: "stroke",
    labels: ["Add", "Remove"],
    glyphs: [
      { rotate: 0, d: ["M 5 12 L 19 12", "M 12 5 L 12 19"] },
      { rotate: 180, d: ["M 5 12 L 19 12", "M 5 12 L 19 12"] }
    ]
  },
  "check-close": {
    mode: "stroke",
    labels: ["Confirm", "Cancel"],
    glyphs: [
      { d: ["M 5 12.5 L 10 17.5 L 19.5 7", "M 12 12 L 12 12 L 12 12"] },
      { d: ["M 6.5 6.5 L 12 12 L 17.5 17.5", "M 17.5 6.5 L 12 12 L 6.5 17.5"] }
    ]
  }
} satisfies Record<IconMorphPreset, { mode: IconMorphMode; labels: readonly string[]; glyphs: readonly MorphGlyph[] }>

function isCollapsed(d: string): boolean {
  const nums = d.match(NUMBER)
  if (!nums || nums.length < 4) return false
  return nums.every((n, i) => n === nums[i % 2])
}

export function normalize(glyphs: readonly MorphGlyph[]): IconMorphSlot[][] {
  const slots = glyphs.reduce((most, s) => Math.max(most, s.d.length), 0)

  return glyphs.map((glyph) =>
    Array.from({ length: slots }, (_, i) => {
      const own = glyph.d[i]
      const sibling = glyphs.find((s) => s.d[i] !== undefined)?.d[i] ?? ""
      const d = own ?? sibling.replace(NUMBER, CENTER)
      return { key: i, d, visible: !isCollapsed(d) }
    })
  )
}

function toIndex(value: number | boolean): number {
  return isBoolean(value) ? (value ? 1 : 0) : Math.trunc(value)
}

// -----------------------------------------------------------------------------
// State: the original's `useIconMorph`
// -----------------------------------------------------------------------------

const Glyph = Schema.Struct({
  d: Schema.Array(Schema.String),
  rotate: Schema.optional(Schema.Number)
})

const IconMorphMessage = UiSchema.TaggedEnum({
  ClickedToggle: {}
})

export const IconMorphEvents = UiSchema.TaggedEnum({
  ActiveChanged: { index: Schema.Number }
})

const resolve = (props: {
  readonly preset?: IconMorphPreset | undefined
  readonly glyphs?: ReadonlyArray<MorphGlyph> | undefined
  readonly mode?: IconMorphMode | undefined
  readonly labels?: ReadonlyArray<string> | undefined
}) => {
  const base = iconMorphPresets[props.preset ?? "menu-close"]!
  return {
    source: props.glyphs ?? base.glyphs,
    names: props.labels ?? base.labels,
    mode: props.mode ?? base.mode
  }
}

const clampIndex = (raw: number, count: number) => (count === 0 ? 0 : Math.min(Math.max(raw, 0), count - 1))

const IconMorphState = Html.component({
  name: "IconMorph",
  props: Schema.Struct({
    preset: Schema.optional(Schema.Literals(["menu-close", "play-pause", "plus-minus", "check-close"])),
    glyphs: Schema.optional(Schema.Array(Glyph)),
    mode: Schema.optional(Schema.Literals(["stroke", "fill"])),
    labels: Schema.optional(Schema.Array(Schema.String)),
    active: Schema.optional(Schema.Union([Schema.Number, Schema.Boolean])),
    defaultActive: Schema.optional(Schema.Union([Schema.Number, Schema.Boolean])),
    size: Schema.optional(Schema.Number),
    strokeWidth: Schema.optional(Schema.Number),
    showLabel: Schema.optional(Schema.Boolean),
    semantics: Schema.optional(Schema.Literals(["label", "pressed", "expanded"])),
    disabled: Schema.optional(Schema.Boolean),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    /** The uncontrolled index. */
    internal: Schema.Number,
    /** The index at first paint. Motion writes everything after that, so the
     * path attributes are rendered from it for the instance's whole life. */
    first: Schema.Number
  }),
  message: IconMorphMessage,
  events: IconMorphEvents
}).make({
  init: ($) => {
    const { source } = resolve($.props)
    const internal = toIndex($.props.defaultActive ?? 0)
    const raw = $.props.active === undefined ? internal : toIndex($.props.active)
    return { internal, first: clampIndex(raw, source.length) }
  },
  update: {
    ClickedToggle: ($) => {
      const { source } = resolve($.props)
      const count = source.length
      if (count === 0) return $.model
      const raw = $.props.active === undefined ? $.model.internal : toIndex($.props.active)
      const wrapped = (((clampIndex(raw, count) + 1) % count) + count) % count
      return $.props.active === undefined
        ? $.evolve({ internal: wrapped }).emit(IconMorphEvents.ActiveChanged({ index: wrapped }))
        : $.emit(IconMorphEvents.ActiveChanged({ index: wrapped }))
    }
  },
  view: (h, model) => {
    const props = h.props
    const { source, names, mode } = resolve(props)
    const count = source.length
    const raw = props.active === undefined ? model.internal : toIndex(props.active)
    const index = clampIndex(raw, count)
    const frames = normalize(source)
    const slots = frames[index] ?? []
    const firstSlots = frames[model.first] ?? []
    const rotate = source[index]?.rotate ?? 0
    const label = names[index] ?? ""

    const size = props.size ?? 20
    const strokeWidth = props.strokeWidth ?? 1.75
    const showLabel = props.showLabel ?? false
    const semantics = props.semantics ?? "label"
    const disabled = props.disabled ?? false
    const reduced = reducedMotion()
    const transition = reduced ? INSTANT : CELL
    const labelTransition = reduced ? INSTANT : CROSSFADE
    const stroked = mode === "stroke"

    // `whileTap` returns to `animate` on release, so the rest value is named.
    const tap = motion({ animate: { y: 0 }, ...(disabled ? {} : { whileTap: { y: 1 } }), transition })
    const spin = { initial: false as const, animate: { rotate }, transition }
    const spinFirst = { initial: false as const, animate: { rotate: source[model.first]?.rotate ?? 0 } }

    return h.button
      .attrs({
        type: "button",
        "aria-label": label,
        class: cn(
          "inline-flex h-9 shrink-0 select-none items-center justify-center gap-2 rounded-md border border-border bg-card text-[0.8125rem] font-medium text-card-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 disabled:opacity-50",
          showLabel ? "px-3" : "w-9",
          props.className
        )
      })
      .attr("disabled", disabled ? "" : undefined)
      .attr("aria-pressed", semantics === "pressed" ? (String(index === 1) as "true" | "false") : undefined)
      .attr("aria-expanded", semantics === "expanded" ? (String(index === 1) as "true" | "false") : undefined)
      .style({ touchAction: "manipulation" })
      .on("click", IconMorphMessage.ClickedToggle())
      .onMount(tap)
      .children(
        h.span
          .attrs({ "aria-hidden": "true", class: "grid shrink-0 place-items-center" })
          .style({ ...firstStyle(spinFirst), width: `${size}px`, height: `${size}px` })
          .onMount(motion(spin))
          .children(
            h.svg
              .attrs({
                viewBox: "0 0 24 24",
                width: String(size),
                height: String(size),
                fill: stroked ? "none" : "currentColor",
                stroke: stroked ? "currentColor" : "none",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
              })
              .attr("stroke-width", stroked ? String(strokeWidth) : undefined)
              .attr("focusable" as any, "false")
              .style({ display: "block" })
              .children(
                slots.map((slot) => {
                  const first = firstSlots[slot.key] ?? slot
                  const target = { d: slot.d, opacity: slot.visible ? 1 : 0 }
                  return h.path
                    .key(String(slot.key))
                    .attrs({ d: first.d, opacity: first.visible ? "1" : "0" })
                    .onMount(motion({ initial: false, animate: target, transition }))
                })
              )
          ),
        showLabel
          ? h.span.attrs({ "aria-hidden": "true", class: "grid" }).children(
            names.map((text, i) => {
              const target = { opacity: i === index ? 1 : 0, y: i === index ? 0 : i < index ? -3 : 3 }
              const firstIndex = model.first
              const firstTarget = {
                opacity: i === firstIndex ? 1 : 0,
                y: i === firstIndex ? 0 : i < firstIndex ? -3 : 3
              }
              return h.span
                .key(String(i))
                .attr("class", "col-start-1 row-start-1 whitespace-nowrap")
                .style(firstStyle({ initial: false, animate: firstTarget }))
                .onMount(motion({ initial: false, animate: target, transition: labelTransition }))
                .children(text)
            })
          )
          : null
      )
  }
})

export interface IconMorphOptions<M> {
  /** Tells two `IconMorph`s in one view apart. */
  readonly key: string
  readonly preset?: IconMorphPreset | undefined
  readonly glyphs?: ReadonlyArray<MorphGlyph> | undefined
  readonly mode?: IconMorphMode | undefined
  readonly labels?: ReadonlyArray<string> | undefined
  readonly active?: number | boolean | undefined
  readonly defaultActive?: number | boolean | undefined
  readonly onActiveChange?: ((index: number) => M | undefined) | undefined
  readonly size?: number | undefined
  readonly strokeWidth?: number | undefined
  readonly showLabel?: boolean | undefined
  readonly semantics?: IconMorphSemantics | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A toggle button whose icon morphs between glyphs (SVG path interpolation).
 *
 * ```ts
 * IconMorph(h, { key: "menu", preset: "menu-close", semantics: "expanded" })
 * ```
 */
export const IconMorph = <M>(h: Html.H<M>, options: IconMorphOptions<M>) => {
  const { key, onActiveChange, ...rest } = options
  const props: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(rest)) if (value !== undefined) props[name] = value
  return IconMorphState(h, {
    key,
    props: props as any,
    onEmit: { ActiveChanged: ({ index }) => onActiveChange?.(index) }
  })
}
