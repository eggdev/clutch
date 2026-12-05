import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, Presence, presence, reducedMotion, targetStyle } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { freeze } from "./_motion-small.ts"
import { styleText, Timer } from "./_motion-small-b.ts"

const SLOT = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const FADE = { duration: 0.24, ease: [0.23, 1, 0.32, 1] } as const
const INSTANT = { duration: 0 } as const

export type PresencePerson = {
  readonly id: string
  readonly name: string
  readonly src?: string | undefined
}

export type UsePresenceOptions = {
  people: ReadonlyArray<PresencePerson>
  max?: number
}

export type UsePresenceResult = {
  ordered: Array<PresencePerson>
  visible: Array<PresencePerson>
  hidden: Array<PresencePerson>
  overflow: number
  total: number
  summary: string
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "?"
  const first = Array.from(words[0]!)[0] ?? ""
  const last = words.length > 1 ? (Array.from(words[words.length - 1]!)[0] ?? "") : ""
  return (first + last).toUpperCase()
}

export function describePresence(names: ReadonlyArray<string>): string {
  if (names.length === 0) return "Nobody here"
  if (names.length === 1) return `${names[0]} is here`
  if (names.length === 2) return `${names[0]} and ${names[1]} are here`
  const rest = names.length - 2
  return `${names[0]}, ${names[1]} and ${rest} ${rest === 1 ? "other" : "others"} are here`
}

/** Each instance remembers the order in which it first saw each person. */
const orders = new Map<string, { seen: Map<string, number>; next: number }>()

/**
 * `usePresence`, the pure part: people in the order they first arrived (a
 * returning person keeps their place in the count), the ones that fit, and
 * the overflow. `memory` tells two instances apart; the announcement delay
 * is the component's timer.
 */
export function orderPresence(
  memory: string,
  { people, max = 5 }: UsePresenceOptions
): UsePresenceResult {
  let order = orders.get(memory)
  if (order === undefined) {
    order = { seen: new Map(), next: 0 }
    orders.set(memory, order)
  }
  for (const person of people) {
    if (!order.seen.has(person.id)) {
      order.seen.set(person.id, order.next)
      order.next += 1
    }
  }
  const seen = order.seen
  const ordered = people.slice().sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0))
  const slots = Math.max(1, max)
  const visible = ordered.slice(0, slots)
  const hidden = ordered.slice(slots)
  return {
    ordered,
    visible,
    hidden,
    overflow: hidden.length,
    total: ordered.length,
    summary: describePresence(ordered.map((person) => person.name))
  }
}

const TILE = "absolute left-0 top-0 select-none rounded-lg bg-border p-[0.1875rem]"
const WELL =
  "relative grid size-full place-items-center overflow-hidden rounded-md bg-muted font-medium leading-none text-muted-foreground"

const PresenceMessage = UiSchema.TaggedEnum({
  Settled: { token: Schema.String },
  Loaded: { id: Schema.String },
  Failed: { id: Schema.String },
  PressedOverflow: {},
  /** A tile finished leaving: draw again without it. */
  Gone: { id: Schema.String }
})

export const PresenceAvatarsEvents = UiSchema.TaggedEnum({
  OverflowSelect: { ids: Schema.Array(Schema.String) }
})

type Tile = { person: PresencePerson; index: number; zIndex: number }

/** What each instance last drew, so a tile that leaves can keep its last look while it fades. */
const drawn = new Map<
  string,
  { tiles: Map<string, Tile>; leaving: Map<string, Tile>; first: Set<string> | undefined; chipPresent: boolean }
>()

const PresenceState = Html.component({
  name: "IxPresenceAvatars",
  props: Schema.Struct({
    uid: Schema.String,
    people: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String, src: Schema.optional(Schema.String) })),
    max: Schema.Number,
    size: Schema.Number,
    overlap: Schema.Number,
    label: Schema.String,
    announceAfter: Schema.Number,
    selectable: Schema.Boolean,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    announcement: Schema.String,
    loaded: Schema.Array(Schema.String),
    failed: Schema.Array(Schema.String),
    gone: Schema.Number
  }),
  message: PresenceMessage,
  events: PresenceAvatarsEvents
}).make({
  init: ($) => ({
    announcement: describePresence($.props.people.map((person) => person.name)),
    loaded: [],
    failed: [],
    gone: 0
  }),
  update: {
    Settled: ($, { token }) => ($.model.announcement === token ? $.model : $.evolve({ announcement: token })),
    Loaded: ($, { id }) => ($.model.loaded.includes(id) ? $.model : $.evolve({ loaded: [...$.model.loaded, id] })),
    Failed: ($, { id }) => ($.model.failed.includes(id) ? $.model : $.evolve({ failed: [...$.model.failed, id] })),
    PressedOverflow: ($) => {
      const memory = drawn.get($.props.uid)
      void memory
      const { hidden } = orderPresence($.props.uid, { people: $.props.people, max: $.props.max })
      return $.evolve({}).emit(PresenceAvatarsEvents.OverflowSelect({ ids: hidden.map((person) => person.id) }))
    },
    Gone: ($, { id }) => {
      drawn.get($.props.uid)?.leaving.delete(id)
      return $.evolve({ gone: $.model.gone + 1 })
    }
  },
  view: (h, model) => {
    const { uid, people, max, size, overlap, label, announceAfter, selectable, className } = h.props
    const reduced = reducedMotion()
    const { ordered, visible, overflow } = orderPresence(uid, { people, max })

    const slots = Math.max(1, max)
    const step = size - overlap
    const chip = size + 8

    const rail = visible.length === 0
      ? 0
      : overflow > 0
      ? visible.length * step + chip
      : (visible.length - 1) * step + size

    // Tiles that were drawn last time and are not any more keep their last look until they have faded.
    let memory = drawn.get(uid)
    const initialRender = memory === undefined
    if (memory === undefined) {
      memory = { tiles: new Map(), leaving: new Map(), first: undefined, chipPresent: false }
      drawn.set(uid, memory)
    }
    const now = new Map<string, Tile>(
      visible.map((person, i) => [person.id, { person, index: i, zIndex: slots - i }] as const)
    )
    if (memory.first === undefined) memory.first = new Set(now.keys())
    for (const [id, tile] of memory.tiles) if (!now.has(id)) memory.leaving.set(id, tile)
    for (const id of now.keys()) memory.leaving.delete(id)
    memory.tiles = now
    void initialRender

    const entries: Array<{ tile: Tile; present: boolean }> = [
      ...[...now.values()].map((tile) => ({ tile, present: true })),
      ...[...memory.leaving.values()].map((tile) => ({ tile, present: false }))
    ]

    const chipText = `+${Math.min(overflow, 99)}`
    const chipOptions = {
      initial: { opacity: 0, scale: 0.86 },
      animate: { opacity: 1, scale: 1, x: visible.length * step },
      exit: { opacity: 0, scale: 0.86 },
      transition: reduced ? INSTANT : SLOT,
      initialOnMount: memory.first.size === 0 ? false : true
    }
    const chipClass =
      "absolute left-0 top-0 grid place-items-center rounded-md border border-border bg-card font-mono text-[0.6563rem] leading-none tabular-nums text-muted-foreground outline-none ring-2 ring-background"
    const railOptions = { initial: false as const, animate: { width: rail }, transition: reduced ? INSTANT : SLOT }

    const tileView = ({ tile, present }: { tile: Tile; present: boolean }) => {
      const { person, index, zIndex } = tile
      const options = {
        initial: { opacity: 0, scale: 0.86, x: index * step },
        animate: { opacity: 1, scale: 1, x: index * step },
        exit: { opacity: 0, scale: 0.86 },
        transition: reduced ? INSTANT : SLOT,
        initialOnMount: memory!.first!.has(person.id) ? false : true
      }
      const first = freeze(
        uid,
        `tile-${person.id}`,
        () => (options.initialOnMount === false ? targetStyle(options.animate, (v) => v) : firstStyle(options))
      )
      const loaded = model.loaded.includes(person.id)
      const failed = model.failed.includes(person.id)
      return Presence(h as any, {
        key: `${uid}-tile-${person.id}`,
        props: presence({ present, ...options }),
        onEmit: { ExitComplete: () => PresenceMessage.Gone({ id: person.id }) },
        view: (p: any) =>
          p
            .element(h.span.attr("aria-hidden", "true").attr("class", TILE))
            ?.attr(
              "style",
              styleText(
                { width: `${size}px`, height: `${size}px`, "z-index": String(zIndex), "font-size": `${Math.round(size * 0.34)}px` },
                first
              )
            )
            ?.children(
              h.span.attr("class", WELL).children(
                initials(person.name),
                person.src && !failed
                  ? (() => {
                    const o = { initial: false as const, animate: { opacity: loaded ? 1 : 0 }, transition: reduced ? INSTANT : FADE }
                    return h.img
                      .key("img")
                      .attrs({
                        src: person.src,
                        alt: "",
                        width: String(size),
                        height: String(size),
                        decoding: "async",
                        class: "absolute inset-0 size-full object-cover"
                      })
                      .style(freeze(uid, `img-${person.id}`, () => firstStyle(o)))
                      .on("load", PresenceMessage.Loaded({ id: person.id }))
                      .on("error", PresenceMessage.Failed({ id: person.id }))
                      .onMount(motion(o))
                  })()
                  : ""
              )
            )
      } as any)
    }

    const chipView = Presence(h as any, {
      key: `${uid}-overflow`,
      props: presence({ present: overflow > 0, ...chipOptions }),
      view: (p: any) => {
        const style = styleText({ width: `${chip}px`, height: `${size}px`, "z-index": "0" })
        const base = selectable
          ? p.element(
            h.button
              .attrs({ type: "button", "aria-label": `Show ${overflow} more` })
              .attr("class", `${chipClass} focus-visible:border-ring`)
              .on("click", PresenceMessage.PressedOverflow())
          )
          : p.element(h.span.attr("aria-hidden", "true").attr("class", chipClass))
        return base
          ?.attr("style", styleText({ width: `${chip}px`, height: `${size}px`, "z-index": "0" }, freeze(uid, "chip", () => firstStyle(chipOptions))))
          ?.children(selectable ? h.span.attr("aria-hidden", "true").children(chipText) : chipText) ?? void style
      }
    } as any)

    return h.div
      .attrs({ role: "group", "aria-label": label })
      .attr("class", cn("inline-flex items-center", className))
      .children(
        h.div
          .key("rail")
          .attr("class", "relative shrink-0")
          .style({ ...freeze(uid, "rail", () => firstStyle(railOptions)), height: `${size}px` })
          .onMount(motion(railOptions))
          .children(entries.map(tileView) as any, chipView as any),
        h.ul.key("names").attr("class", "sr-only").children(
          ordered.map((person) => h.li.key(`${uid}-name-${person.id}`).children(person.name))
        ),
        h.span
          .key("status")
          .attrs({ role: "status", "aria-live": "polite", "aria-atomic": "true" })
          .attr("class", "sr-only")
          .onMount(
            Timer({ token: describePresence(ordered.map((person) => person.name)), ms: announceAfter }).pipe(
              Mount.map((t) => PresenceMessage.Settled({ token: t.token }))
            )
          )
          .children(model.announcement)
      )
  }
})

export interface PresenceAvatarsOptions<M> {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly people: ReadonlyArray<PresencePerson>
  readonly max?: number | undefined
  readonly size?: number | undefined
  readonly overlap?: number | undefined
  readonly label?: string | undefined
  readonly announceAfter?: number | undefined
  /** With it the overflow chip is a button that reports the hidden people. */
  readonly onOverflowSelect?: ((hidden: Array<PresencePerson>) => M | undefined) | undefined
  readonly className?: string | undefined
}

/** A row of overlapping avatars for the people here, with a `+n` chip for the rest. */
export const PresenceAvatars = <M>(h: Html.H<M>, o: PresenceAvatarsOptions<M>) =>
  PresenceState(h, {
    key: o.key,
    props: {
      uid: h.id("presence-avatars", o.key),
      people: o.people.map((person) => ({
        id: person.id,
        name: person.name,
        ...(person.src === undefined ? {} : { src: person.src })
      })),
      max: o.max ?? 5,
      size: o.size ?? 28,
      overlap: o.overlap ?? 9,
      label: o.label ?? "People here",
      announceAfter: o.announceAfter ?? 900,
      selectable: o.onOverflowSelect !== undefined,
      ...(o.className === undefined ? {} : { className: o.className })
    },
    onEmit: {
      OverflowSelect: ({ ids }: { ids: ReadonlyArray<string> }) =>
        o.onOverflowSelect?.(o.people.filter((person) => ids.includes(person.id)))
    }
  } as any)
