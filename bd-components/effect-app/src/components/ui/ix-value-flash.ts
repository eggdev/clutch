import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, Presence, presence, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"
import { Timer } from "./_motion-small-b.ts"

// ValueFlash: numeric readout that rolls, tints, and shows a direction glyph when its value changes. Restyled onto the
// catalog's semantic tokens so every design system themes it.

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const

const ROLL = { type: "spring", stiffness: 460, damping: 32, mass: 0.55 } as const

const POP = { type: "spring", stiffness: 640, damping: 22, mass: 0.7 } as const

const LIFT = { type: "spring", stiffness: 380, damping: 26, mass: 0.7 } as const

const SETTLE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const

const CLEAR = { duration: 0.16, ease: [0.4, 0, 1, 1] } as const
const DROP = { duration: 0.14, ease: [0.4, 0, 1, 1] } as const
const STILL = { duration: 0 } as const

const GLYPH = {
  up: "M128 68 L210 180 H46 Z",
  down: "M128 188 L46 76 H210 Z"
} as const

export type FlashDirection = "up" | "down"

export type UseValueFlashOptions = {
  hold?: number
  compare?: (next: number, previous: number) => number
}

const Direction = Schema.Literals(["up", "down"])

const FlashMessage = UiSchema.TaggedEnum({
  /** The value moved: `useValueFlash`'s effect over `[value, hold]`. */
  Changed: { direction: Direction },
  /** `hold` ms after the last change. */
  Released: { id: Schema.Number },
  Announced: { token: Schema.String },
  Gone: { kind: Schema.Literals(["roll", "glyph"]), id: Schema.Number }
})

const Leaving = Schema.Struct({
  kind: Schema.Literals(["roll", "glyph"]),
  id: Schema.Number,
  text: Schema.String,
  direction: Schema.NullOr(Direction)
})

const compares = new Map<string, (next: number, previous: number) => number>()

/** Watches `value` and reports the direction of each change. */
const WatchValue = behavior(
  "IxValueFlashWatch",
  { value: Schema.Number, uid: Schema.String },
  ({ args, send }) => {
    let prior = args.value
    const cleanup = () => undefined
    return Object.assign(cleanup, {
      update: (next: typeof args) => {
        if (Object.is(prior, next.value)) return
        const before = prior
        prior = next.value
        const rank = compares.get(next.uid)
        const delta = rank ? rank(next.value, before) : next.value - before
        if (delta === 0) return
        send(FlashMessage.Changed({ direction: delta > 0 ? "up" : "down" }) as never)
      }
    })
  },
  { restart: "update" }
)

/**
 * `useValueFlash`: the direction of the last change and whether it is still
 * flashing (`hold` ms after it). The component holds both; `ValueFlash` reads
 * them from its own state.
 */
const FlashState = Html.component({
  name: "IxValueFlash",
  props: Schema.Struct({
    uid: Schema.String,
    value: Schema.Number,
    text: Schema.String,
    label: Schema.optional(Schema.String),
    hold: Schema.Number,
    announceAfter: Schema.Number,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    direction: Schema.NullOr(Direction),
    changeId: Schema.Number,
    flashing: Schema.Boolean,
    settled: Schema.String,
    leaving: Schema.Array(Leaving)
  }),
  message: FlashMessage
}).make({
  init: ($) => ({ direction: null, changeId: 0, flashing: false, settled: $.props.text, leaving: [] }),
  update: {
    Changed: ($, { direction }) => {
      const m = $.model
      // The roll's old element last drew the new text with the old direction;
      // the glyph of the last change, if still on screen, leaves with it.
      const leaving = [
        ...m.leaving,
        { kind: "roll" as const, id: m.changeId, text: $.props.text, direction: m.direction },
        ...(m.flashing && m.direction !== null
          ? [{ kind: "glyph" as const, id: m.changeId, text: "", direction: m.direction }]
          : [])
      ]
      return $.evolve({ direction, changeId: m.changeId + 1, flashing: true, leaving })
    },
    Released: ($, { id }) => ($.model.changeId === id && $.model.flashing ? $.evolve({ flashing: false }) : $.model),
    Announced: ($, { token }) => ($.model.settled === token ? $.model : $.evolve({ settled: token })),
    Gone: ($, { kind, id }) =>
      $.evolve({ leaving: $.model.leaving.filter((item) => !(item.kind === kind && item.id === id)) })
  },
  view: (h, model) => {
    const { uid, value, text, label, hold, announceAfter, className } = h.props
    const reduced = reducedMotion()
    const { direction, flashing, changeId } = model

    const tone = flashing
      ? direction === "up" ? "text-[var(--success,oklch(0.63_0.15_155))]" : "text-destructive"
      : "text-foreground"

    const tint = direction === "up" ? "bg-[var(--success,oklch(0.63_0.15_155))]/12" : "bg-destructive/10"

    const root = {
      initial: false as const,
      animate: { scale: reduced ? 1 : flashing ? 1.05 : 1 },
      transition: reduced ? STILL : flashing ? LIFT : SETTLE
    }
    const tintOptions = {
      initial: { opacity: 0 },
      animate: { opacity: flashing ? 1 : 0 },
      transition: reduced ? STILL : flashing ? CELL : CLEAR
    }

    const rolls = [
      ...model.leaving.filter((item) => item.kind === "roll").map((item) => ({ ...item, present: false })),
      { kind: "roll" as const, id: changeId, text, direction, present: true }
    ]
    const glyphs = [
      ...model.leaving.filter((item) => item.kind === "glyph").map((item) => ({ ...item, present: false })),
      { kind: "glyph" as const, id: changeId, text: "", direction, present: flashing && direction !== null }
    ].filter((item) => item.direction !== null)

    return h.span
      .attr(
        "class",
        cn(
          "relative inline-grid grid-flow-col items-center gap-1.5 rounded-md px-1.5 py-[0.1875rem] text-[0.8125rem] font-medium tabular-nums transition-colors duration-base",
          tone,
          className
        )
      )
      .style(freeze(uid, "root", () => firstStyle(root)))
      .onMount(motion(root))
      .children(
        direction
          ? h.span
            .key("tint")
            .attr("aria-hidden", "true")
            .attr("class", `pointer-events-none absolute inset-0 rounded-md ${tint}`)
            .style(freeze(uid, "tint", () => firstStyle(tintOptions)))
            .onMount(motion(tintOptions))
          : "",
        h.span
          .key("roll")
          .attr("aria-hidden", "true")
          .attr("class", "relative inline-grid overflow-hidden")
          .onMount(WatchValue({ value, uid }))
          .children(
            rolls.map((entry) =>
              Presence(h as any, {
                key: `${uid}-roll-${entry.id}`,
                props: presence({
                  present: entry.present,
                  initial: reduced
                    ? { opacity: 0 }
                    : { opacity: 0, y: entry.direction === "down" ? "-0.85em" : "0.85em", filter: "blur(5px)" },
                  animate: { opacity: 1, y: "0em", filter: "blur(0px)" },
                  exit: reduced
                    ? { opacity: 0, transition: STILL }
                    : {
                      opacity: 0,
                      y: entry.direction === "down" ? "0.7em" : "-0.7em",
                      filter: "blur(4px)",
                      transition: DROP
                    },
                  transition: reduced ? STILL : ROLL,
                  initialOnMount: entry.id !== 0
                }),
                onEmit: { ExitComplete: () => FlashMessage.Gone({ kind: "roll", id: entry.id }) },
                view: (p: any) =>
                  p
                    .element(
                      h.span.attr(
                        "class",
                        entry.present
                          ? "col-start-1 row-start-1"
                          : "col-start-1 row-start-1 absolute whitespace-nowrap"
                      )
                    )
                    ?.children(entry.text)
              } as any)
            ) as any
          ),
        h.span
          .key("glyph")
          .attr("aria-hidden", "true")
          .attr("class", "relative grid size-[1em] place-items-center")
          .onMount(Timer({ token: `hold-${changeId}`, ms: flashing ? hold : -1 }).pipe(Mount.map(() => FlashMessage.Released({ id: changeId }))))
          .children(
            glyphs.map((entry) =>
              Presence(h as any, {
                key: `${uid}-glyph-${entry.id}-${entry.direction}`,
                props: presence({
                  present: entry.present,
                  initial: reduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.4, y: entry.direction === "up" ? "0.3em" : "-0.3em" },
                  animate: { opacity: 1, scale: 1, y: "0em" },
                  exit: reduced ? { opacity: 0, transition: STILL } : { opacity: 0, scale: 0.8, transition: CLEAR },
                  transition: reduced ? STILL : POP
                }),
                onEmit: { ExitComplete: () => FlashMessage.Gone({ kind: "glyph", id: entry.id }) },
                view: (p: any) =>
                  p
                    .element(
                      h.svg.attrs({
                        viewBox: "0 0 256 256",
                        fill: "currentColor",
                        class: "col-start-1 row-start-1 block h-[0.68em] w-[0.68em]"
                      })
                    )
                    ?.children(h.path.attr("d", GLYPH[entry.direction!]))
              } as any)
            ) as any
          ),
        h.span
          .key("live")
          .attr("class", "sr-only")
          .attr("aria-live", "polite")
          .onMount(Timer({ token: text, ms: announceAfter }).pipe(Mount.map((t) => FlashMessage.Announced({ token: t.token }))))
          .children(label ? `${label}: ${model.settled}` : model.settled)
      )
  }
})

export interface ValueFlashOptions {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly value: number
  readonly format?: ((value: number) => string) | undefined
  readonly label?: string | undefined
  readonly hold?: number | undefined
  readonly announceAfter?: number | undefined
  /** A positive result flashes up, a negative one down, zero not at all. */
  readonly compare?: ((next: number, previous: number) => number) | undefined
  readonly className?: string | undefined
}

/** A numeric readout that rolls, tints and shows a direction glyph when its value changes. */
export const ValueFlash = <M>(h: Html.H<M>, o: ValueFlashOptions) => {
  const uid = h.id("value-flash", o.key)
  if (o.compare) compares.set(uid, o.compare)
  else compares.delete(uid)
  return FlashState(h, {
    key: o.key,
    props: {
      uid,
      value: o.value,
      text: o.format ? o.format(o.value) : String(o.value),
      hold: o.hold ?? 900,
      announceAfter: o.announceAfter ?? 700,
      ...(o.label === undefined ? {} : { label: o.label }),
      ...(o.className === undefined ? {} : { className: o.className })
    }
  })
}
