// WizardSteps: multi-step wizard with a numbered tile rail, sliding panels, and focus handoff. Restyled onto the
// catalog's semantic tokens so every design system themes it.

import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, reducedMotion } from "@/lib/motion"
import type { Transition } from "@/lib/motion"
import { presenceMount } from "./_motion-steps"
import type { PresenceReport } from "./_motion-steps"

const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1]
const EXIT_EASE: [number, number, number, number] = [0.4, 0, 1, 1]

const RAIL: Transition = { type: "spring", stiffness: 520, damping: 40, mass: 0.5 }
const CROSSFADE: Transition = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 }

export type WizardDirection = 1 | -1

function clampIndex(value: number, total: number) {
  if (total < 1) return 0
  return Math.max(0, Math.min(total - 1, Math.trunc(value)))
}

// -----------------------------------------------------------------------------
// State (useWizard)
// -----------------------------------------------------------------------------

const Direction = Schema.Literals([1, -1])
const Intent = Schema.Literals(["list", "panel"])
const COMPLETE_KEY = "__complete"

const WizardMessage = UiSchema.TaggedEnum({
  Went: { target: Schema.Number, intent: Intent },
  PressedKey: { key: Schema.String },
  PressedNext: {},
  Seen: { index: Schema.Number },
  Entered: { id: Schema.String },
  Exited: { id: Schema.String },
})

export const WizardEvents = UiSchema.TaggedEnum({
  ChangedIndex: { index: Schema.Number, direction: Direction },
  Completed: {},
})

const handledKeys = new Set(["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"])

type Props = {
  readonly steps: ReadonlyArray<{ readonly id: string; readonly label: string }>
  readonly index?: number | undefined
  readonly defaultIndex?: number | undefined
  readonly complete: boolean
}
type Model = {
  readonly internal: number
  readonly furthest: number
  readonly seenIndex: number
  readonly seenDirection: WizardDirection
  readonly ready: boolean
  readonly focusSeq: number
  readonly focusIntent: "list" | "panel"
  readonly mounted: ReadonlyArray<string>
}

const currentOf = (props: Props, model: Model) =>
  clampIndex(props.index ?? model.internal, props.steps.length)

const currentKey = (props: Props, current: number) =>
  props.complete ? COMPLETE_KEY : (props.steps[current]?.id ?? "")

/** Whether the presence element `id` is wanted now (it may still be exiting). */
const isPresent = (props: Props, model: Model, id: string) => {
  const current = currentOf(props, model)
  if (id === "back") return current !== 0
  if (id === "advance") return !props.complete
  return id === `panel:${currentKey(props, current)}`
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const goTo = ($: any, target: number, intent: "list" | "panel") => {
  const total = $.props.steps.length
  const current = currentOf($.props, $.model)
  const next = clampIndex(target, total)
  if (next === current) return $.model
  const direction: WizardDirection = next > current ? 1 : -1
  return $
    .evolve({
      ...($.props.index === undefined ? { internal: next } : {}),
      focusIntent: intent,
      focusSeq: $.model.focusSeq + 1,
    })
    .emit(WizardEvents.ChangedIndex({ index: next, direction }))
}

/**
 * The wizard's state: the controllable index (`defaultIndex`, or `index`
 * with `ChangedIndex`), the furthest step reached, the direction of the last
 * move, the elements still leaving (`AnimatePresence`), and the focus a step
 * change asks for (the current tile of the rail, or the panel).
 */
export const WizardStepsState = Html.component({
  name: "WizardSteps",
  props: Schema.Struct({
    steps: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.optional(Schema.Number),
    complete: Schema.Boolean,
  }),
  model: Schema.Struct({
    internal: Schema.Number,
    furthest: Schema.Number,
    seenIndex: Schema.Number,
    seenDirection: Direction,
    ready: Schema.Boolean,
    focusSeq: Schema.Number,
    focusIntent: Intent,
    mounted: Schema.Array(Schema.String),
  }),
  message: WizardMessage,
  events: WizardEvents,
}).make({
  init: ($) => {
    const total = $.props.steps.length
    const internal = clampIndex($.props.defaultIndex ?? 0, total)
    const current = clampIndex($.props.index ?? internal, total)
    const props = $.props as Props
    const ids = [
      `panel:${currentKey(props, current)}`,
      ...(current !== 0 ? ["back"] : []),
      ...(!props.complete ? ["advance"] : []),
    ]
    return {
      internal,
      furthest: current,
      seenIndex: current,
      seenDirection: 1 as const,
      ready: false,
      focusSeq: 0,
      focusIntent: "list" as const,
      mounted: ids,
    }
  },
  update: {
    Went: ($, { target, intent }) => goTo($, target, intent),
    PressedKey: ($, { key }) => {
      const total = $.props.steps.length
      const at = currentOf($.props, $.model)
      const furthest = Math.min(Math.max($.model.furthest, at), Math.max(total - 1, 0))
      let target = at
      if (key === "ArrowRight" || key === "ArrowDown") target = at + 1
      else if (key === "ArrowLeft" || key === "ArrowUp") target = at - 1
      else if (key === "Home") target = 0
      else if (key === "End") target = furthest
      else return $.model
      return goTo($, Math.min(clampIndex(target, total), furthest), "list")
    },
    PressedNext: ($) => {
      const at = currentOf($.props, $.model)
      if (at >= $.props.steps.length - 1) return $.emit(WizardEvents.Completed())
      return goTo($, at + 1, "panel")
    },
    // The render's own bookkeeping (`useState` during render in the hook):
    // the index and direction of the last render, and the furthest reached.
    Seen: ($, { index }) => {
      const same = $.model.seenIndex === index
      const direction: WizardDirection = same
        ? $.model.seenDirection
        : index > $.model.seenIndex
        ? 1
        : -1
      const furthest = Math.max($.model.furthest, index)
      if (same && $.model.ready && furthest === $.model.furthest) return $.model
      return $.evolve({ seenIndex: index, seenDirection: direction, furthest, ready: true })
    },
    Entered: ($, { id }) => ($.model.mounted.includes(id) ? $.model : $.evolve({ mounted: [...$.model.mounted, id] })),
    Exited: ($, { id }) =>
      isPresent($.props as Props, $.model as Model, id)
        ? $.model
        : $.evolve({ mounted: $.model.mounted.filter((mounted) => mounted !== id) }),
  },
  parts: (p, model) => {
    const props = p.props as Props
    const total = props.steps.length
    const at = clampIndex(props.index ?? model.internal, total)
    const furthest = Math.min(Math.max(model.furthest, at), Math.max(total - 1, 0))
    const direction: WizardDirection = at === model.seenIndex ? model.seenDirection : at > model.seenIndex ? 1 : -1
    const isFirst = at === 0
    const isLast = at === total - 1
    const wanted = (id: string) => isPresent(props, model as Model, id) || model.mounted.includes(id)
    const key = currentKey(props, at)
    // Old panels first, as `AnimatePresence` keeps leaving children in place.
    const panelKeys = [
      ...model.mounted.filter((id) => id.startsWith("panel:")).map((id) => id.slice("panel:".length)),
      ...(model.mounted.includes(`panel:${key}`) ? [] : [key]),
    ]
    const skipInitial = !model.ready

    const element = (
      id: string,
      b: any,
      spec: {
        readonly initial?: Record<string, unknown>
        readonly animate?: Record<string, unknown>
        readonly exit?: Record<string, unknown>
        readonly transition?: Transition
        readonly exitTransition?: Transition
      }
    ) =>
      b.onMount(
        presenceMount(isPresent(props, model as Model, id), { ...spec, skipInitial }).pipe(
          Mount.map((report: PresenceReport) =>
            report._tag === "Entered" ? WizardMessage.Entered({ id }) : WizardMessage.Exited({ id })
          )
        )
      )

    return {
      index: at,
      direction,
      furthest,
      total,
      isFirst,
      isLast,
      complete: props.complete,
      panelKeys,
      wanted,
      /** The root: reports the index each render (the hook's bookkeeping) and moves focus after a step change. */
      root: p.part((b) =>
        b.onMount(
          TrackWizard({ index: at, seq: model.focusSeq, intent: model.focusIntent }).pipe(
            Mount.map((index: number) => WizardMessage.Seen({ index }))
          )
        )
      ),
      /** A reached tile: select on click, arrow keys, Home and End. */
      tileButton: p.part("button", (b, i: number) =>
        b
          .on("click", () => (i === at ? undefined : WizardMessage.Went({ target: i, intent: "list" })))
          .on("keydown", ({ key }) => (handledKeys.has(key) ? WizardMessage.PressedKey({ key }) : undefined), {
            preventDefault: true,
          })),
      back: p.part("button", (b, spec: Parameters<typeof element>[2]) =>
        element("back", b.on("click", WizardMessage.Went({ target: at - 1, intent: "panel" })), spec)),
      advance: p.part("button", (b, spec: Parameters<typeof element>[2]) =>
        element("advance", b.on("click", WizardMessage.PressedNext()), spec)),
      panel: p.part((b, panelKey: string, spec: Parameters<typeof element>[2]) =>
        element(`panel:${panelKey}`, b, spec)),
    }
  },
})

/**
 * Reports the index after each render, and when the step changed because of
 * the user, moves focus: to the current tile of the rail, or to the panel's
 * viewport.
 */
const TrackWizard = Mount.makeStream(
  "TrackWizard",
  { args: { index: Schema.Number, seq: Schema.Number, intent: Schema.String } },
  (node: unknown, args, changes) =>
    Stream.callback<number>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        let seq = args.seq
        Queue.offerUnsafe(queue, args.index)
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              Queue.offerUnsafe(queue, next.index)
              if (next.seq === seq) return
              seq = next.seq
              if (next.intent === "list") {
                node.querySelector<HTMLButtonElement>('button[data-current="true"]')?.focus()
              } else {
                node.querySelector<HTMLElement>(':scope > [role="group"]')?.focus({ preventScroll: true })
              }
            })
          )
        )
      })
    )
)

// -----------------------------------------------------------------------------
// Styled
// -----------------------------------------------------------------------------

export type WizardStep<Content = unknown> = {
  id: string
  label: string
  content: Content
}

export interface WizardStepsOptions<M, C> {
  /** Tells two wizards in one view apart. */
  readonly key?: string | undefined
  readonly steps: ReadonlyArray<WizardStep<C>>
  readonly index?: number | undefined
  readonly defaultIndex?: number | undefined
  readonly onIndexChange?: ((index: number, direction: WizardDirection) => M | undefined) | undefined
  readonly onComplete?: (() => M | undefined) | undefined
  readonly complete?: boolean | undefined
  readonly height?: number | undefined
  readonly backLabel?: string | undefined
  readonly nextLabel?: string | undefined
  readonly finishLabel?: string | undefined
  readonly completeLabel?: string | undefined
  readonly completeHint?: string | undefined
  readonly label?: string | undefined
  readonly className?: string | undefined
}

export const WizardSteps = <M, C extends View.Content<M, any>>(
  h: Html.H<M>,
  {
    key,
    steps,
    index,
    defaultIndex = 0,
    onIndexChange,
    onComplete,
    complete = false,
    height = 184,
    backLabel = "Back",
    nextLabel = "Next",
    finishLabel = "Finish",
    completeLabel = "All set",
    completeHint = "Step back to change anything",
    label = "Steps",
    className = "",
  }: WizardStepsOptions<M, C>
) => {
  const reduced = reducedMotion()

  return WizardStepsState(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      steps: steps.map((step) => ({ id: step.id, label: step.label })),
      ...(index === undefined ? {} : { index }),
      defaultIndex,
      complete,
    },
    onEmit: {
      ChangedIndex: ({ index, direction }) => onIndexChange?.(index, direction),
      Completed: () => onComplete?.(),
    },
    view: (wizard) => {
      const { index: at, direction, furthest, total, isFirst, isLast } = wizard
      const step = steps[at]
      if (step === undefined) return h.div

      const position = `Step ${at + 1} of ${total}: ${step.label}`
      const panelTransition: Transition = reduced ? { duration: 0 } : CROSSFADE

      const panelSpec = {
        initial: reduced ? { opacity: 0 } : { opacity: 0, x: direction * 22 },
        animate: reduced ? { opacity: 1 } : { opacity: 1, x: 0 },
        exit: reduced ? { opacity: 0 } : { opacity: 0, x: direction * -22 },
        transition: panelTransition,
        exitTransition: (reduced ? { duration: 0 } : { duration: 0.14, ease: EXIT_EASE }) as Transition,
      }

      const check = (size: string, width: string) =>
        h.svg
          .attrs({ width: size, height: size, viewBox: "0 0 256 256", fill: "none", "aria-hidden": "true" })
          .children(
            h.polyline.attrs({
              points: "216 72 104 184 48 128",
              stroke: "currentColor",
              "stroke-width": width,
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            })
          )

      return wizard.root(h.div.attr("class", `w-full ${className}`)).children(
        h.p.attr("aria-live", "polite").class("sr-only").children(position),
        h.span
          .attr("aria-hidden", "true")
          .class("mb-2 grid select-none text-[0.8125rem] font-medium text-foreground")
          .children(
            steps.map((s, i) =>
              h.span
                .key(s.id)
                .class("col-start-1 row-start-1 truncate")
                .onMount(
                  motion({
                    initial: false,
                    animate: { opacity: i === at ? 1 : 0 },
                    transition: reduced ? { duration: 0 } : CROSSFADE,
                  })
                )
                .children(s.label)
            )
          ),
        h.ol
          .attr("aria-label", label)
          .class("mb-4 flex list-none items-center gap-1 p-0")
          .children(
            steps.map((s, i) => {
              const done = complete || i < at
              const here = !complete && i === at

              const tile = h.span
                .attr("aria-hidden", "true")
                .class(
                  `grid size-7 place-items-center rounded-md border text-[0.7188rem] font-medium tabular-nums shadow-sm transition-colors duration-fast ${
                    done
                      ? "border-primary bg-primary text-primary-foreground"
                      : here
                        ? "border-border bg-card text-card-foreground"
                        : "border-border bg-card text-muted-foreground/70"
                  }`
                )
                .onMount(
                  motion({
                    initial: false,
                    animate: { scale: here ? 1 : 0.92 },
                    transition: reduced ? { duration: 0 } : RAIL,
                  })
                )
                .children(done ? check("12", "24") : String(i + 1))

              return h.li
                .key(s.id)
                .class("flex flex-1 items-center gap-1 last:flex-none")
                .children(
                  i <= furthest
                    ? wizard
                      .tileButton(
                        h.button
                          .key("tile-button")
                          .attr("type", "button")
                          .attr("data-current", here ? "true" : undefined)
                          .attr("tabindex", here ? "0" : "-1")
                          .attr("aria-current", here ? "step" : undefined)
                          .attr("aria-label", `Step ${i + 1} of ${total}: ${s.label}`)
                          .class("rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"),
                        i
                      )
                      .children(tile)
                    : h.span
                      .key("tile-static")
                      .children(h.span.class("sr-only").children(`Step ${i + 1} of ${total}: ${s.label}`), tile),
                  i < total - 1
                    ? h.span
                      .attr("aria-hidden", "true")
                      .class("relative h-[0.1875rem] flex-1 overflow-hidden rounded-[0.125rem] bg-muted")
                      .children(
                        h.span
                          .class("absolute inset-0 origin-left rounded-[0.125rem] bg-primary")
                          .onMount(
                            motion({
                              initial: false,
                              animate: { scaleX: complete || i < at ? 1 : 0 },
                              transition: reduced ? { duration: 0 } : RAIL,
                            })
                          )
                      )
                    : null
                )
            })
          ),
        h.div
          .attr("tabindex", "-1")
          .attr("role", "group")
          .attr("aria-label", position)
          .style({ height: `${height}px` })
          .class(
            "relative overflow-hidden rounded-lg border border-border bg-card shadow-sm outline-none transition-[border-color,box-shadow] duration-fast focus-visible:border-ring"
          )
          .children(
            wizard.panelKeys.map((panelKey) => {
              const content = panelKey === "__complete"
                ? h.div.class("flex h-full flex-col items-center justify-center gap-1.5").children(
                  h.p.class("text-[0.8125rem] font-medium text-foreground").children(completeLabel),
                  h.p.class("text-[0.7813rem] text-muted-foreground/70").children(completeHint)
                )
                : steps.find((s) => s.id === panelKey)?.content
              return wizard
                .panel(
                  h.div
                    .key(panelKey)
                    .style({ scrollbarGutter: "stable" })
                    .class(
                      "absolute inset-0 overflow-y-auto overscroll-contain p-4 text-[0.8438rem] leading-relaxed text-card-foreground"
                    ),
                  panelKey,
                  panelSpec
                )
                .children(content as any)
            })
          ),
        h.div.class("mt-3 flex h-9 items-center gap-3").children(
          wizard.wanted("back")
            ? wizard
              .back(
                h.button
                  .key("back")
                  .attr("type", "button")
                  .class(
                    "h-9 rounded-md border border-border bg-card px-3 text-[0.8125rem] font-medium text-foreground outline-none transition-[border-color,box-shadow] duration-fast hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                  ),
                {
                  initial: { opacity: 0 },
                  animate: { opacity: 1 },
                  exit: { opacity: 0 },
                  transition: reduced ? { duration: 0 } : { duration: 0.16, ease: EASE },
                  exitTransition: reduced ? { duration: 0 } : { duration: 0.12, ease: EXIT_EASE },
                }
              )
              .children(backLabel)
            : null,
          wizard.wanted("advance")
            ? wizard
              .advance(
                h.button
                  .key("advance")
                  .attr("type", "button")
                  .attr("aria-label", isLast ? finishLabel : nextLabel)
                  .class(
                    "ml-auto grid h-9 place-items-center rounded-md bg-primary px-3.5 text-[0.8125rem] font-medium text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                  ),
                {
                  initial: { opacity: 0, scale: 0.96 },
                  animate: { opacity: 1, scale: 1 },
                  exit: { opacity: 0, scale: 0.96 },
                  transition: reduced ? { duration: 0 } : CROSSFADE,
                  exitTransition: reduced ? { duration: 0 } : { duration: 0.14, ease: EXIT_EASE },
                }
              )
              .children(
                h.span
                  .attr("aria-hidden", "true")
                  .class("invisible col-start-1 row-start-1")
                  .children(finishLabel.length > nextLabel.length ? finishLabel : nextLabel),
                h.span
                  .attr("aria-hidden", "true")
                  .class("col-start-1 row-start-1")
                  .onMount(
                    motion({
                      initial: false,
                      animate: { opacity: isLast ? 0 : 1 },
                      transition: reduced ? { duration: 0 } : CROSSFADE,
                    })
                  )
                  .children(nextLabel),
                h.span
                  .attr("aria-hidden", "true")
                  .class("col-start-1 row-start-1")
                  .onMount(
                    motion({
                      initial: false,
                      animate: { opacity: isLast ? 1 : 0 },
                      transition: reduced ? { duration: 0 } : CROSSFADE,
                    })
                  )
                  .children(finishLabel)
              )
            : null
        )
      )
    },
  })
}
