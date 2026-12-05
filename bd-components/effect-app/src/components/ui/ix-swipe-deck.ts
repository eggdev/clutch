import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { animate, type AnimationPlaybackControls } from "motion"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { dragController, interp, motionValue, transformString } from "./_motion-gesture.ts"
import { behavior, freeze } from "./_motion-small.ts"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const DISCLOSE = { type: "spring", stiffness: 150, damping: 27, mass: 1 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const LEAVE = [0.4, 0, 1, 1] as const
const INSTANT = { duration: 0 } as const

export type SwipeChoice = "left" | "right"

const Choice = Schema.Literals(["left", "right"])

const rotateOf = interp([-200, 0, 200], [-8, 0, 8], false)
const fadeOf = interp([-340, -150, 0, 150, 340], [0, 1, 1, 1, 0])

const SwipeMessage = UiSchema.TaggedEnum({
  Decide: { choice: Choice },
  Undo: {},
  Clear: {},
  Reported: { dx: Schema.Number },
  Released: { dx: Schema.Number, vx: Schema.Number },
  Exited: { at: Schema.Number }
})

export const SwipeDeckEvents = UiSchema.TaggedEnum({
  /** `onDecide`: card `index` was kept or skipped. */
  Decided: { index: Schema.Number, choice: Choice },
  /** `onUndo`: the decision on card `index` was taken back. */
  Undone: { index: Schema.Number }
})

type Msg = typeof SwipeMessage.Type

const Exiting = Schema.Struct({
  at: Schema.Number,
  depth: Schema.Number,
  dir: Schema.Number,
  entryX: Schema.Number,
  commit: Schema.Number
})

const stackOf = (index: number, total: number, peek: number): Array<number> => {
  const out: Array<number> = []
  for (let i = index; i < Math.min(total, index + Math.max(1, peek)); i++) out.push(i)
  return out
}

// -----------------------------------------------------------------------------
// The deck: keys, and clearing the intent when the window loses attention
// -----------------------------------------------------------------------------

const Deck = behavior("IxSwipeDeckKeys", {}, ({ node, send }) => {
  const message = (m: Msg) => send(m as never)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== node) return
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      message(SwipeMessage.Decide({ choice: "left" }))
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      message(SwipeMessage.Decide({ choice: "right" }))
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault()
      message(SwipeMessage.Undo())
    } else if (event.key === "Escape") {
      message(SwipeMessage.Clear())
    }
  }
  const bail = () => message(SwipeMessage.Clear())
  const hidden = () => {
    if (document.hidden) bail()
  }
  node.addEventListener("keydown", onKeyDown)
  window.addEventListener("blur", bail)
  document.addEventListener("visibilitychange", hidden)
  return () => {
    node.removeEventListener("keydown", onKeyDown)
    window.removeEventListener("blur", bail)
    document.removeEventListener("visibilitychange", hidden)
  }
})

// -----------------------------------------------------------------------------
// A card: x / y / scale values, drag, and the exit
// -----------------------------------------------------------------------------

const CardArgs = {
  at: Schema.Number,
  depth: Schema.Number,
  active: Schema.Boolean,
  exiting: Schema.Boolean,
  exitDir: Schema.Number,
  entryX: Schema.Number,
  commit: Schema.Number,
  reduced: Schema.Boolean
}

const targets = (a: { depth: number; commit: number }) => ({
  y: a.depth * 10 - a.commit * 10,
  scale: 1 - a.depth * 0.045 + a.commit * 0.045
})

const Card = behavior(
  "IxSwipeDeckCard",
  CardArgs,
  ({ node, args, send }) => {
    const message = (m: Msg) => send(m as never)
    let a = args
    const start = targets(a)
    const x = motionValue(a.entryX)
    const y = motionValue(start.y)
    const scale = motionValue(start.scale)
    let lastY = start.y
    let lastScale = start.scale
    let dragging = false
    let generation = 0
    let exitControls: Array<AnimationPlaybackControls> = []

    const render = () => {
      const px = x.get()
      node.style.transform = transformString({ x: px, y: y.get(), scale: scale.get(), rotate: rotateOf(px) })
      node.style.opacity = String(fadeOf(px))
    }
    x.on("change", render)
    y.on("change", render)
    scale.on("change", render)
    render()
    node.style.zIndex = String(10 - a.depth)

    const transitionOf = () => (a.reduced ? INSTANT : a.active ? { ...CROSSFADE, delay: 0.1 } : CROSSFADE)

    const settleDrag = () => {
      const base = targets(a)
      const wantY = base.y
      const wantScale = dragging && !a.reduced ? 1.03 : base.scale
      if (wantY !== lastY) {
        lastY = wantY
        animate(y, wantY, transitionOf() as never)
      }
      if (wantScale !== lastScale) {
        lastScale = wantScale
        animate(scale, wantScale, transitionOf() as never)
      }
    }

    const disclose = () => {
      if (x.get() === 0) return
      animate(x, 0, (a.reduced ? INSTANT : DISCLOSE) as never)
    }

    const startExit = () => {
      const id = ++generation
      node.style.zIndex = "12"
      const x1 = animate(
        x,
        a.exitDir * 560,
        (a.reduced ? INSTANT : { duration: 0.3, ease: LEAVE }) as never
      )
      const border = animate(
        node,
        { borderColor: "var(--card)" },
        (a.reduced ? INSTANT : { duration: 0.1, ease: "linear" }) as never
      )
      exitControls = [x1, border]
      Promise.all([x1.finished, border.finished]).then(
        () => {
          if (id === generation) message(SwipeMessage.Exited({ at: a.at }))
        },
        () => undefined
      )
    }

    const cancelExit = () => {
      generation++
      for (const c of exitControls) c.stop()
      exitControls = []
      node.style.borderColor = ""
      node.style.zIndex = String(10 - a.depth)
    }

    disclose()
    if (a.exiting) startExit()

    const controller = dragController(node, x, () => ({
      axis: "x",
      directionLock: true,
      momentum: false,
      elastic: 1,
      constraints: () => ({ min: 0, max: 0 }),
      transition: { bounceStiffness: 260, bounceDamping: 34 },
      canStart: () => a.active && !a.exiting,
      onStart: () => {
        dragging = true
        settleDrag()
      },
      onDrag: (info) => message(SwipeMessage.Reported({ dx: info.offset.x })),
      onEnd: (info) => message(SwipeMessage.Released({ dx: info.offset.x, vx: info.velocity.x })),
      onFinish: () => {
        if (!dragging) return
        dragging = false
        settleDrag()
      }
    }))

    return Object.assign(
      () => {
        controller.destroy()
        generation++
        for (const c of exitControls) c.stop()
        x.stop()
        y.stop()
        scale.stop()
      },
      {
        update: (next: typeof args) => {
          const previous = a
          a = next
          if (next.exiting && !previous.exiting) {
            startExit()
            return
          }
          if (!next.exiting && previous.exiting) cancelExit()
          if (next.exiting) return
          if (next.depth !== previous.depth) node.style.zIndex = String(10 - next.depth)
          if (next.entryX !== previous.entryX) disclose()
          settleDrag()
        }
      }
    )
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// State: `useSwipeDeck`
// -----------------------------------------------------------------------------

const DeckState = Html.component({
  name: "IxSwipeDeck",
  props: Schema.Struct({
    count: Schema.Number,
    threshold: Schema.Number,
    steps: Schema.Number,
    flick: Schema.Number,
    peek: Schema.Number
  }),
  model: Schema.Struct({
    decisions: Schema.Array(Choice),
    flowDir: Schema.Number,
    flowKind: Schema.Literals(["decide", "undo"]),
    intentDir: Schema.Number,
    intentStep: Schema.Number,
    exiting: Schema.Array(Exiting)
  }),
  message: SwipeMessage,
  events: SwipeDeckEvents
}).make({
  init: () => ({ decisions: [], flowDir: 1, flowKind: "decide" as const, intentDir: 0, intentStep: 0, exiting: [] }),
  update: {
    Decide: ($, { choice }) => decide($, choice),
    Undo: ($) => {
      const total = Math.max(0, Math.floor($.props.count))
      const decisions = $.model.decisions
      if (decisions.length === 0) return $.model
      const at = decisions.length
      const last = decisions[at - 1]
      const dir = last === "right" ? 1 : -1
      const before = stackOf(Math.min(at, total), total, $.props.peek)
      const after = stackOf(Math.min(at - 1, total), total, $.props.peek)
      const exiting = reconcile($.model, before, after, Math.min(at, total), dir, $.props.steps)
      return $.evolve({
        decisions: decisions.slice(0, at - 1),
        flowDir: dir,
        flowKind: "undo" as const,
        intentDir: 0,
        intentStep: 0,
        exiting
      }).emit(SwipeDeckEvents.Undone({ index: at - 1 }))
    },
    Clear: ($) => ($.model.intentStep === 0 && $.model.intentDir === 0 ? $.model : $.evolve({ intentDir: 0, intentStep: 0 })),
    Reported: ($, { dx }) => {
      const grain = Math.max(1, Math.floor($.props.steps))
      const reach = Math.max(1, $.props.threshold)
      const step = Math.min(grain, Math.round((Math.abs(dx) / reach) * grain))
      const dir = step === 0 ? 0 : dx > 0 ? 1 : -1
      return $.model.intentDir === dir && $.model.intentStep === step ? $.model : $.evolve({ intentDir: dir, intentStep: step })
    },
    Released: ($, { dx, vx }) => {
      const reach = Math.max(1, $.props.threshold)
      const far = Math.abs(dx) >= reach
      const fast = Math.abs(vx) >= $.props.flick && Math.abs(dx) >= reach * 0.35
      if (!far && !fast) {
        return $.model.intentStep === 0 && $.model.intentDir === 0 ? $.model : $.evolve({ intentDir: 0, intentStep: 0 })
      }
      return decide($, (far ? dx : vx) > 0 ? "right" : "left")
    },
    Exited: ($, { at }) => $.evolve({ exiting: $.model.exiting.filter((e) => e.at !== at) })
  },
  parts: (p, model) => {
    const total = Math.max(0, Math.floor(p.props.count))
    const grain = Math.max(1, Math.floor(p.props.steps))
    const index = Math.min(model.decisions.length, total)
    return {
      index,
      count: total,
      remaining: total - index,
      done: index >= total,
      steps: grain,
      intentDir: model.intentDir,
      intentStep: model.intentStep,
      flowDir: model.flowDir,
      flowKind: model.flowKind,
      canUndo: model.decisions.length > 0,
      exiting: model.exiting,
      deck: p.part((b: any) => b.onMount(Deck({}))),
      card: p.part(
        (b: any, c: {
          at: number
          depth: number
          active: boolean
          exiting: boolean
          exitDir: number
          entryX: number
          commit: number
          reduced: boolean
        }) => b.onMount(Card(c))
      ),
      skip: p.part("button", (b: any) => b.on("click", SwipeMessage.Decide({ choice: "left" }))),
      keep: p.part("button", (b: any) => b.on("click", SwipeMessage.Decide({ choice: "right" }))),
      undo: p.part("button", (b: any) => b.on("click", SwipeMessage.Undo()))
    }
  }
})

const reconcile = (
  model: { exiting: ReadonlyArray<typeof Exiting.Type>; intentStep: number },
  before: ReadonlyArray<number>,
  after: ReadonlyArray<number>,
  oldIndex: number,
  dir: number,
  steps: number
) => {
  const grain = Math.max(1, Math.floor(steps))
  const kept = model.exiting.filter((e) => !after.includes(e.at))
  const leaving = before.filter((at) => !after.includes(at))
  const fresh = leaving.map((at) => {
    const depth = at - oldIndex
    return {
      at,
      depth,
      dir,
      entryX: 0,
      commit: depth === 1 ? model.intentStep / grain : 0
    }
  })
  const ids = new Set(fresh.map((e) => e.at))
  return [...kept.filter((e) => !ids.has(e.at)), ...fresh]
}

function decide($: any, choice: SwipeChoice) {
  const total = Math.max(0, Math.floor($.props.count))
  const at = $.model.decisions.length
  if (at >= total) return $.model
  const dir = choice === "right" ? 1 : -1
  const before = stackOf(at, total, $.props.peek)
  const after = stackOf(at + 1, total, $.props.peek)
  const exiting = reconcile($.model, before, after, at, dir, $.props.steps)
  return $.evolve({
    decisions: [...$.model.decisions, choice],
    flowDir: dir,
    flowKind: "decide" as const,
    intentDir: 0,
    intentStep: 0,
    exiting
  }).emit(SwipeDeckEvents.Decided({ index: at, choice }))
}

// -----------------------------------------------------------------------------
// View
// -----------------------------------------------------------------------------

const glyph = (h: Html.H<any>, children: ReadonlyArray<unknown>) =>
  (h.svg as any)
    .attrs({ width: "12", height: "12", viewBox: "0 0 256 256", fill: "none", "aria-hidden": "true" })
    .children(...children)

const stroke = {
  stroke: "currentColor",
  "stroke-width": "16",
  "stroke-linecap": "round"
} as const

const iconLeft = (h: Html.H<any>) =>
  glyph(h, [
    h.line.attrs({ x1: "200", y1: "56", x2: "56", y2: "200", ...stroke } as any),
    h.line.attrs({ x1: "200", y1: "200", x2: "56", y2: "56", ...stroke } as any)
  ])
const iconRight = (h: Html.H<any>) =>
  glyph(h, [h.polyline.attrs({ points: "216 72 104 184 48 128", ...stroke, "stroke-linejoin": "round" } as any)])
const iconUndo = (h: Html.H<any>) =>
  glyph(h, [
    h.polyline.attrs({ points: "72 104 24 104 24 56", ...stroke, "stroke-linejoin": "round" } as any),
    h.path.attrs({ d: "M67.6,192.1a88,88,0,1,0,0-128.2L24,104", ...stroke, "stroke-linejoin": "round" } as any)
  ])

const CONTROL =
  "inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-[0.75rem] font-medium text-foreground outline-none transition-[background-color,border-color,opacity] duration-fast hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"

const spent = (out: boolean) => (out ? "opacity-0" : "")

export interface SwipeDeckOptions<M, T> {
  /** Tells two decks in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<T>
  readonly itemKey: (item: T) => string
  readonly itemLabel: (item: T) => string
  /** A card's content. */
  readonly children: (item: T) => any
  readonly onDecide?: ((item: T, choice: SwipeChoice) => M | undefined) | undefined
  readonly onUndo?: ((item: T) => M | undefined) | undefined
  readonly label?: string | undefined
  readonly leftLabel?: string | undefined
  readonly rightLabel?: string | undefined
  readonly undoLabel?: string | undefined
  readonly emptyLabel?: string | undefined
  readonly height?: number | undefined
  readonly threshold?: number | undefined
  readonly steps?: number | undefined
  readonly peek?: number | undefined
  readonly className?: string | undefined
}

/**
 * A stack of swipeable cards: drag a card (or use the arrow keys or the
 * buttons) to keep or skip it, Backspace or Undo brings the last one back.
 */
export const SwipeDeck = <M, T>(h: Html.H<M>, options: SwipeDeckOptions<M, T>) => {
  const uid = h.id("swipe-deck", options.key)
  const hintId = `${uid}-hint`
  const items = options.items
  const reduced = reducedMotion()
  const {
    label = "Card deck",
    leftLabel = "Skip",
    rightLabel = "Keep",
    undoLabel = "Undo",
    emptyLabel = "Deck cleared",
    height = 180,
    threshold = 92,
    steps = 6,
    peek = 3,
    className = ""
  } = options
  return DeckState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { count: items.length, threshold, steps, flick: 520, peek },
    onEmit: {
      Decided: ({ index, choice }: { index: number; choice: SwipeChoice }) => {
        const item = items[index]
        return item === undefined ? undefined : options.onDecide?.(item, choice)
      },
      Undone: ({ index }: { index: number }) => {
        const item = items[index]
        return item === undefined ? undefined : options.onUndo?.(item)
      }
    },
    view: (deck: any) => {
      const grain: number = deck.steps
      const stack = stackOf(deck.index, items.length, peek)
      const liveCard = (at: number) => {
        const depth = at - deck.index
        const active = depth === 0
        return {
          at,
          depth,
          active,
          exiting: false,
          exitDir: deck.flowDir as number,
          entryX: depth === 0 && deck.flowKind === "undo" ? (deck.flowDir as number) * 560 : 0,
          commit: active ? 0 : depth === 1 ? deck.intentStep / grain : 0
        }
      }
      const exitingCards = (deck.exiting as ReadonlyArray<typeof Exiting.Type>).map((e) => ({
        at: e.at,
        depth: e.depth,
        active: e.depth === 0,
        exiting: true,
        exitDir: e.dir,
        entryX: e.entryX,
        commit: e.commit
      }))
      // AnimatePresence keeps an exiting card where it was: ordered by item.
      const cards = [...stack.map(liveCard), ...exitingCards.filter((e) => !stack.includes(e.at))].sort((p, q) => p.at - q.at)

      const badge = (card: ReturnType<typeof liveCard>, side: -1 | 1, text: string, place: string) => {
        const on = deck.intentDir === side
        const badgeMotion = {
          initial: false as const,
          animate: { opacity: on ? deck.intentStep / grain : 0, scale: on ? 1 : 0.94 },
          transition: reduced ? INSTANT : CELL
        }
        return h.span
          .key(`badge-${side}`)
          .attr("aria-hidden", "true")
          .attr(
            "class",
            `pointer-events-none absolute top-3 whitespace-nowrap rounded-md border bg-card px-2 py-1 text-[0.6563rem] font-semibold uppercase tracking-[0.08em] transition-colors duration-fast ${
              on && deck.intentStep >= grain
                ? "border-[var(--ring)] text-[var(--ring)]"
                : "border-border text-foreground"
            } ${place}`
          )
          .style(freeze(uid, `badge-${card.at}-${side}`, () => firstStyle({ ...badgeMotion, animate: { opacity: 0, scale: 0.94 } })))
          .onMount(motion(badgeMotion))
          .children(text)
      }

      const current = items[deck.index]
      const done: boolean = deck.done
      const emptyMotion = {
        initial: false as const,
        animate: { opacity: done ? 1 : 0 },
        transition: reduced ? INSTANT : CROSSFADE
      }

      return h.div.attr("class", `w-full ${className}`).children(
        deck
          .deck(
            h.div
              .attr("role", "group")
              .attr("aria-roledescription", "card deck")
              .attr("tabindex", "0")
              .attr("aria-label", label)
              .attr("aria-describedby", hintId)
              .style({ height: `${height + 26}px` })
              .attr(
                "class",
                "relative w-full overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
              )
          )
          .children(
            h.div
              .attr(
                "class",
                "absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_right,transparent,oklch(0_0_0)_1.25rem,oklch(0_0_0)_calc(100%-1.25rem),transparent)]"
              )
              .children(
                h.div
                  .key("empty")
                  .attr("aria-hidden", done ? "false" : "true")
                  .attr(
                    "class",
                    "absolute inset-x-5 top-0 z-0 grid place-items-center rounded-xl bg-muted px-4 text-center text-[0.7813rem] text-muted-foreground"
                  )
                  .style({ height: `${height}px`, ...freeze(uid, "empty", () => firstStyle(emptyMotion)) })
                  .onMount(motion(emptyMotion))
                  .children(emptyLabel),
                cards.map((card) => {
                  const item = items[card.at] as T
                  return deck
                    .card(
                      h.div
                        .key(`card-${options.itemKey(item)}`)
                        .attr("role", "group")
                        .attr("aria-label", options.itemLabel(item))
                        .attr("aria-hidden", card.active ? "false" : "true")
                        .attr("inert", card.active ? undefined : "")
                        .attr("draggable", card.active ? "false" : undefined)
                        .style({ height: `${height}px`, transformOrigin: "50% 100%", touchAction: "pan-y" })
                        .attr(
                          "class",
                          `absolute inset-x-5 top-0 select-none overflow-hidden rounded-xl border border-border bg-card text-card-foreground ${
                            card.active ? "cursor-grab shadow-lg active:cursor-grabbing" : "shadow-sm"
                          }`
                        ),
                      { ...card, reduced }
                    )
                    .children(
                      options.children(item),
                      card.active ? badge(card, -1, leftLabel, "left-3") : "",
                      card.active ? badge(card, 1, rightLabel, "right-3") : ""
                    )
                })
              )
          ),
        h.div.attr("class", "mt-3 grid h-8 grid-cols-[1fr_auto_1fr] items-center gap-3").children(
          deck
            .skip(
              h.button
                .key("skip")
                .attr("type", "button")
                .attr("inert", done ? "" : undefined)
                .attr("class", `${CONTROL} justify-self-start ${spent(done)}`)
            )
            .children(iconLeft(h), h.span.children(leftLabel)),
          h.span.attr("class", "flex items-center gap-2 font-mono text-[0.6563rem] tabular-nums text-muted-foreground").children(
            h.span.attr("aria-hidden", "true").attr("class", "inline-grid justify-items-end").children(
              h.span.attr("class", "invisible col-start-1 row-start-1").children(String(items.length)),
              h.span.attr("class", "col-start-1 row-start-1").children(String(deck.remaining))
            ),
            h.span.attr("aria-hidden", "true").children("left"),
            deck
              .undo(
                h.button
                  .key("undo")
                  .attr("type", "button")
                  .attr("inert", deck.canUndo ? undefined : "")
                  .attr(
                    "class",
                    `inline-flex items-center gap-1 rounded-sm px-1 py-0.5 text-foreground outline-none transition-[background-color,box-shadow,opacity] duration-fast hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${spent(!deck.canUndo)}`
                  )
              )
              .children(iconUndo(h), h.span.children(undoLabel))
          ),
          deck
            .keep(
              h.button
                .key("keep")
                .attr("type", "button")
                .attr("inert", done ? "" : undefined)
                .attr("class", `${CONTROL} justify-self-end ${spent(done)}`)
            )
            .children(h.span.children(rightLabel), iconRight(h))
        ),
        h.p
          .attr("aria-live", "polite")
          .attr("aria-atomic", "true")
          .attr("class", "sr-only")
          .children(
            done || current === undefined
              ? emptyLabel
              : `${options.itemLabel(current)}. Card ${deck.index + 1} of ${items.length}.`
          ),
        h.span
          .attr("id", hintId)
          .attr("class", "sr-only")
          .children("Left and right arrow keys decide the top card. Backspace brings the last one back.")
      )
    }
  } as any)
}
