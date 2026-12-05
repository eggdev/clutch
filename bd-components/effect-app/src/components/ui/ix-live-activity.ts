import { animate } from "motion"
import { Effect, Queue, Schema, Stream } from "effect"
import { Command, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, Presence, presence, reducedMotion } from "@/lib/motion"
import { reactTask } from "@/lib/react-task"
import { pathLengthAttrs, spin } from "./_motion-small-c"

const SURFACE = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const SMALL = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const
const FILL = { type: "spring", stiffness: 210, damping: 34, mass: 0.9 } as const
const EASE = [0.23, 1, 0.32, 1] as const
const LEAVE = [0.4, 0, 1, 1] as const
const DRAW = { duration: 0.3, ease: EASE } as const
const INSTANT = { duration: 0 } as const

const PEEK_FOR = 2600
const LEAVE_DELAY = 160

const face = (on: boolean) => (on ? "" : "pointer-events-none")

export type ActivityPhase = "running" | "success" | "error"

const Phase = Schema.Literals(["running", "success", "error"])

export const Activity = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  detail: Schema.optional(Schema.String),
  progress: Schema.optional(Schema.NullOr(Schema.Number)),
  phase: Phase,
  /** `action`: a label for the button; its press is the `ActionClicked` event. */
  action: Schema.optional(Schema.Struct({ label: Schema.String }))
})
export type Activity = typeof Activity.Type

const LiveActivityMessage = UiSchema.TaggedEnum({
  /** The activity prop changed (also sent once at mount). */
  ActivityChanged: { activity: Schema.NullOr(Activity), json: Schema.String, spoken: Schema.String },
  PeekEnded: {},
  HoverChanged: { hovered: Schema.Boolean },
  FocusChanged: { focused: Schema.Boolean },
  Escaped: {},
  ClickedAction: {},
  ClickedDismiss: {},
  ExitCompleted: {}
})

export const LiveActivityEvents = UiSchema.TaggedEnum({
  Dismissed: {},
  ActionClicked: {}
})

/**
 * What `LiveActivity` does with the DOM and the clock: peeks the card open for
 * a moment whenever the activity changes, holds it open while the pointer or
 * focus is inside (with a short grace period on leave), measures the compact
 * and expanded faces so the card can animate to their size, and announces
 * each new phase politely.
 *
 * The element is the region `<div>`: its first `<div>` child is the card, whose
 * first and second children are the compact and expanded faces.
 */
const LiveBehavior = Mount.makeStream(
  "IxLiveActivityBehavior",
  { args: { activity: Schema.String, expanded: Schema.Boolean, reduced: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof LiveActivityMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root = node
        let current = args
        const send = (message: typeof LiveActivityMessage.Type) => {
          Queue.offerUnsafe(queue, message)
        }

        // --- the activity: peek and announce ---------------------------------
        const said = new Set<string>()
        let peekTimer: ReturnType<typeof setTimeout> | undefined
        let previous: string | undefined
        const onActivity = (json: string) => {
          if (json === previous) return
          previous = json
          if (peekTimer !== undefined) clearTimeout(peekTimer)
          peekTimer = undefined
          const activity = json === "" ? null : (JSON.parse(json) as Activity)
          let spoken = ""
          if (activity !== null) {
            peekTimer = setTimeout(() => {
              peekTimer = undefined
              send(LiveActivityMessage.PeekEnded())
            }, PEEK_FOR)
            const key = `${activity.id}:${activity.phase}`
            if (!said.has(key)) {
              if (said.size > 64) said.clear()
              said.add(key)
              spoken = activity.phase === "running"
                ? `${activity.title} started.`
                : activity.phase === "success"
                ? `${activity.title} finished.`
                : `${activity.title} failed.`
            }
          }
          send(LiveActivityMessage.ActivityChanged({ activity, json, spoken }))
        }
        onActivity(args.activity)
        yield* Effect.addFinalizer(() => Effect.sync(() => peekTimer !== undefined && clearTimeout(peekTimer)))

        // --- measuring and sizing the card ---------------------------------------
        // The card springs to the size of the face that is showing. Each face is
        // measured (offset size, as the layout effect in React does) whenever it
        // resizes, and the card animates only when the target moved by half a pixel.
        const sizes = { c: { w: 0, h: 0 }, e: { w: 0, h: 0 } }
        let applied: { w: number; h: number } | undefined
        const podOf = () => root.querySelector(":scope > div") as HTMLElement | null
        const apply = () => {
          const pod = podOf()
          if (pod === null) return
          const target = current.expanded ? sizes.e : sizes.c
          if (target.w === 0 || target.h === 0) return
          if (applied !== undefined && Math.abs(applied.w - target.w) < 0.5 && Math.abs(applied.h - target.h) < 0.5) return
          applied = { w: target.w, h: target.h }
          animate(
            pod,
            { width: target.w, height: target.h } as never,
            (current.reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36, mass: 0.9 }) as never
          )
        }
        const read = () => {
          const pod = podOf()
          const c = pod?.children[0] as HTMLElement | undefined
          const e = pod?.children[1] as HTMLElement | undefined
          if (c) sizes.c = { w: c.offsetWidth, h: c.offsetHeight }
          if (e) sizes.e = { w: e.offsetWidth, h: e.offsetHeight }
          apply()
        }
        const resize = new ResizeObserver(read)
        const watch = () => {
          resize.disconnect()
          const pod = podOf()
          if (pod === null) {
            applied = undefined
            return
          }
          for (const child of Array.from(pod.children).slice(0, 2)) resize.observe(child)
          read()
        }
        const mutations = new MutationObserver(watch)
        mutations.observe(root, { childList: true })
        watch()
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            resize.disconnect()
            mutations.disconnect()
          })
        )

        // --- hover, focus, Escape ----------------------------------------------
        let leaveTimer: ReturnType<typeof setTimeout> | undefined
        const onEnter = () => {
          if (leaveTimer !== undefined) clearTimeout(leaveTimer)
          leaveTimer = undefined
          // React renders the state a pointer event sets a task later.
          reactTask(() => send(LiveActivityMessage.HoverChanged({ hovered: true })))
        }
        const onLeave = () => {
          if (leaveTimer !== undefined) clearTimeout(leaveTimer)
          leaveTimer = setTimeout(() => {
            leaveTimer = undefined
            send(LiveActivityMessage.HoverChanged({ hovered: false }))
          }, LEAVE_DELAY)
        }
        const onFocusIn = () => send(LiveActivityMessage.FocusChanged({ focused: true }))
        const onFocusOut = (event: FocusEvent) => {
          if (!(event.relatedTarget instanceof Node && root.contains(event.relatedTarget))) {
            send(LiveActivityMessage.FocusChanged({ focused: false }))
          }
        }
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return
          event.preventDefault()
          send(LiveActivityMessage.Escaped())
        }
        const listeners = [
          ["pointerenter", onEnter],
          ["pointerleave", onLeave],
          ["focusin", onFocusIn],
          ["focusout", onFocusOut],
          ["keydown", onKeyDown]
        ] as const
        for (const [type, handler] of listeners) root.addEventListener(type, handler as EventListener)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            for (const [type, handler] of listeners) root.removeEventListener(type, handler as EventListener)
            if (leaveTimer !== undefined) clearTimeout(leaveTimer)
          })
        )

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const expandedChanged = next.expanded !== current.expanded
            current = next
            onActivity(next.activity)
            if (expandedChanged) apply()
          })
        ).pipe(Effect.forkScoped)
      })
    )
)

const LiveActivityState = Html.component({
  name: "IxLiveActivity",
  props: Schema.Struct({
    activity: Schema.NullOr(Activity),
    dismissible: Schema.Boolean,
    width: Schema.Number,
    dismissLabel: Schema.String,
    label: Schema.String,
    className: Schema.String
  }),
  model: Schema.Struct({
    /** The last activity, kept so the card keeps its content while it leaves. */
    shown: Schema.NullOr(Activity),
    hovered: Schema.Boolean,
    focused: Schema.Boolean,
    peeking: Schema.Boolean,
    spoken: Schema.String,
    /** The activity (as JSON) the behavior has already seen. */
    ack: Schema.String
  }),
  message: LiveActivityMessage,
  events: LiveActivityEvents
}).make({
  init: ($) => ({
    shown: $.props.activity,
    hovered: false,
    focused: false,
    peeking: false,
    spoken: "",
    ack: ""
  }),
  update: {
    ActivityChanged: ($, { activity, json, spoken }) =>
      activity === null
        ? $.model
        : $.evolve({
          shown: activity,
          peeking: true,
          ack: json,
          ...(spoken === "" ? {} : { spoken })
        }),
    PeekEnded: ($) => $.evolve({ peeking: false }),
    HoverChanged: ($, { hovered }) => $.evolve({ hovered }),
    FocusChanged: ($, { focused }) => $.evolve({ focused }),
    Escaped: ($) => {
      const phase = ($.props.activity ?? $.model.shown)?.phase ?? "running"
      if (phase === "running") return $.evolve({ hovered: false })
      return $.props.dismissible ? $.emit(LiveActivityEvents.Dismissed()) : $.model
    },
    ClickedAction: ($) => $.emit(LiveActivityEvents.ActionClicked()),
    ClickedDismiss: ($) => $.emit(LiveActivityEvents.Dismissed()),
    ExitCompleted: ($) =>
      $.props.activity !== null
        ? $.model
        : $.evolve({ shown: null, hovered: false, focused: false, peeking: false, ack: "" })
  },
  view: (h, model) => {
    const reduced = reducedMotion()
    const { width, dismissLabel, label, className, dismissible } = h.props
    const present = h.props.activity !== null
    const activity = h.props.activity ?? model.shown
    const phase: ActivityPhase = activity?.phase ?? "running"
    const json = h.props.activity === null ? "" : JSON.stringify(h.props.activity)
    // A new activity peeks open as soon as it renders, as the effect that sets
    // `peeking` does before the first paint in React.
    const fresh = present && json !== model.ack
    const expanded = activity !== null && (model.hovered || model.focused || model.peeking || fresh || phase === "error")

    const percent = activity?.progress === null || activity?.progress === undefined
      ? null
      : Math.round(Math.min(1, Math.max(0, activity.progress)) * 100)

    const glyph = () => {
      const layer = (kind: "running" | "success" | "error", tone: string, content: any) => {
        const options = {
          initial: false as const,
          animate: {
            opacity: phase === kind ? 1 : 0,
            scale: reduced ? 1 : phase === kind ? 1 : 0.7
          },
          transition: reduced ? INSTANT : SMALL
        }
        return h.span
          .key(kind)
          .class(`col-start-1 row-start-1 flex ${tone}`.trim())
          .style(firstStyle(options))
          .onMount(motion(options))
          .children(content)
      }
      const svg = (extra: Record<string, string> = {}) =>
        (h.svg as any).attrs({ width: "13", height: "13", viewBox: "0 0 12 12", "aria-hidden": "true", ...extra })

      const running = reduced
        ? svg().children(
          h.circle.attrs({
            cx: "6",
            cy: "6",
            r: "4.4",
            stroke: "currentColor",
            "stroke-width": "1.6",
            fill: "none",
            class: "text-muted-foreground/70",
            opacity: "0.4"
          } as any)
        )
        : svg({ class: "text-[var(--ring)]" })
          .style({ transformOrigin: "50% 50%" })
          .onMount(spin(true, 0.85, false))
          .children(
            h.circle.attrs({
              cx: "6",
              cy: "6",
              r: "4.4",
              stroke: "currentColor",
              "stroke-width": "1.6",
              fill: "none",
              opacity: "0.25"
            } as any),
            h.path.attrs({
              d: "M6 1.6a4.4 4.4 0 0 1 4.4 4.4",
              stroke: "currentColor",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              fill: "none"
            } as any)
          )

      const checkOptions = {
        initial: false as const,
        animate: { pathLength: phase === "success" ? 1 : 0 },
        transition: reduced ? INSTANT : DRAW
      }
      const check = svg({ fill: "none" }).children(
        h.path
          .attrs({
            d: "M2.4 6.4 4.8 8.8 9.6 3.4",
            stroke: "currentColor",
            "stroke-width": "1.6",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            ...pathLengthAttrs(phase === "success" ? 1 : 0)
          } as any)
          .onMount(motion(checkOptions))
      )

      const alert = svg({ fill: "none" }).children(
        h.path.attrs({ d: "M6 2.6v3.6", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" } as any),
        h.rect.attrs({ x: "5.2", y: "8.2", width: "1.6", height: "1.6", rx: "0.4", fill: "currentColor" } as any)
      )

      return h.span.class("grid size-[1.125rem] shrink-0 place-items-center").children(
        layer("running", "", running),
        layer("success", "text-[var(--success,oklch(0.63_0.15_155))]", check),
        layer("error", "text-destructive", alert)
      )
    }

    const compactOptions = {
      initial: false as const,
      animate: { opacity: expanded ? 0 : 1 },
      transition: reduced ? INSTANT : CROSSFADE
    }
    const expandedOptions = {
      initial: false as const,
      animate: { opacity: expanded ? 1 : 0 },
      transition: reduced ? INSTANT : CROSSFADE
    }
    const fill = {
      initial: false as const,
      animate: { scaleX: (percent ?? 0) / 100 },
      transition: reduced ? INSTANT : FILL
    }

    const pod = Presence(h as any, {
      key: "pod",
      props: presence({
        present,
        initial: reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.9, filter: "blur(6px)" },
        animate: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
        exit: reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97, filter: "blur(3px)" },
        exitTransition: reduced ? INSTANT : { duration: 0.16, ease: LEAVE },
        transition: reduced
          ? INSTANT
          : { ...SURFACE, opacity: { duration: 0.2, ease: EASE }, filter: { duration: 0.2, ease: EASE } },
        style: { "transform-origin": "50% 0%" }
      }),
      onEmit: { ExitComplete: () => LiveActivityMessage.ExitCompleted() },
      view: (p: any) =>
        activity === null
          ? View.text("")
          : p
            .element(
              h.div.attr(
                "class",
                "pointer-events-auto relative overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-lg"
              )
            )
            ?.children(
              h.div
                .attr("aria-hidden", String(expanded) as any)
                .attr("inert", expanded ? "" : undefined)
                .class(`absolute left-0 top-0 flex h-8 w-max items-center gap-1.5 px-2.5 ${face(!expanded)}`)
                .style(firstStyle(compactOptions))
                .onMount(motion(compactOptions))
                .children(
                  glyph(),
                  percent !== null && phase === "running"
                    ? h.span.class("font-mono text-[0.6563rem] tabular-nums text-muted-foreground").children(`${percent}%`)
                    : h.span.class("max-w-[7.5rem] truncate text-[0.75rem] font-medium text-foreground").children(activity.title)
                ),
              h.div
                .attr("aria-hidden", String(!expanded) as any)
                .attr("inert", !expanded ? "" : undefined)
                .class(`absolute left-0 top-0 px-3.5 py-3 ${face(expanded)}`)
                .style({ width: `${width}px`, ...firstStyle(expandedOptions) })
                .onMount(motion(expandedOptions))
                .children(
                  h.div.class("flex items-center gap-2").children(
                    glyph(),
                    h.span.class("min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-foreground").children(activity.title),
                    activity.action
                      ? h.button
                        .attr("type", "button")
                        .attr("tabindex", expanded ? "0" : "-1")
                        .attr(
                          "class",
                          "inline-flex h-[1.5rem] shrink-0 select-none items-center whitespace-nowrap rounded-md border border-border bg-card px-2 text-[0.6875rem] font-medium text-foreground shadow-sm outline-none transition-[background-color,border-color,box-shadow] duration-fast hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 active:translate-y-px"
                        )
                        .on("click", LiveActivityMessage.ClickedAction())
                        .children(activity.action.label)
                      : null,
                    dismissible && phase !== "running"
                      ? h.button
                        .attr("type", "button")
                        .attr("tabindex", expanded ? "0" : "-1")
                        .attr("aria-label", dismissLabel)
                        .attr(
                          "class",
                          "grid size-[1.375rem] shrink-0 place-items-center rounded-md text-muted-foreground/70 transition-colors duration-fast hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                        )
                        .on("click", LiveActivityMessage.ClickedDismiss())
                        .children(
                          (h.svg as any)
                            .attrs({ width: "10", height: "10", viewBox: "0 0 12 12", fill: "none", "aria-hidden": "true" })
                            .children(
                              h.path.attrs({
                                d: "M2.8 2.8l6.4 6.4M9.2 2.8l-6.4 6.4",
                                stroke: "currentColor",
                                "stroke-width": "1.6",
                                "stroke-linecap": "round"
                              } as any)
                            )
                        )
                      : null
                  ),
                  activity.detail
                    ? h.p.class("mt-1 truncate pl-[1.625rem] text-[0.7188rem] text-muted-foreground").children(activity.detail)
                    : null,
                  percent !== null && phase !== "error"
                    ? h.div.class("mt-2.5 flex items-center gap-2 pl-[1.625rem]").children(
                      h.div.class("min-w-0 flex-1 rounded-sm bg-muted p-[0.125rem]").children(
                        h.div.class("relative h-[0.25rem] overflow-hidden rounded-[0.125rem]").children(
                          h.span
                            .attr("aria-hidden", "true")
                            .class("absolute inset-0 block origin-left rounded-[0.125rem] bg-[var(--ring)]")
                            .style(firstStyle(fill))
                            .onMount(motion(fill))
                        )
                      ),
                      h.span.class("shrink-0 font-mono text-[0.6563rem] tabular-nums text-muted-foreground").children(`${percent}%`)
                    )
                    : null
                )
            ) ?? View.text("")
    } as any)

    return h.div
      .attr("role", "region")
      .attr("aria-label", label)
      .attr("class", `pointer-events-none flex justify-center ${className}`)
      .onMount(LiveBehavior({ activity: json, expanded, reduced }))
      .children(
        pod as any,
        h.span.attr("role", "status").attr("aria-live", "polite").class("sr-only").children(model.spoken)
      )
  }
})

export interface LiveActivityOptions<M> {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined
  readonly activity: Activity | null
  /** `onDismiss`: shows the dismiss button on finished activities. */
  readonly onDismiss?: (() => M | undefined) | undefined
  /** The button of `activity.action`. */
  readonly onAction?: (() => M | undefined) | undefined
  readonly width?: number | undefined
  readonly dismissLabel?: string | undefined
  readonly label?: string | undefined
  readonly className?: string | undefined
}

/**
 * A compact status pod that opens into a card for a moment, whenever the
 * activity changes, and while it is hovered, focused or failed.
 */
export const LiveActivity = <M>(h: Html.H<M>, options: LiveActivityOptions<M>) =>
  LiveActivityState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      activity: options.activity,
      dismissible: options.onDismiss !== undefined,
      width: options.width ?? 300,
      dismissLabel: options.dismissLabel ?? "Dismiss activity",
      label: options.label ?? "Activity",
      className: options.className ?? ""
    },
    onEmit: {
      Dismissed: () => options.onDismiss?.(),
      ActionClicked: () => options.onAction?.()
    }
  } as any)

// -----------------------------------------------------------------------------
// useLiveActivity
// -----------------------------------------------------------------------------

/** What `start` takes (the original's `ActivityInput`). */
export const ActivityInput = Schema.Struct({
  title: Schema.String,
  detail: Schema.optional(Schema.String),
  progress: Schema.optional(Schema.NullOr(Schema.Number))
})
export type ActivityInput = typeof ActivityInput.Type

/**
 * The state `useLiveActivity` keeps in refs and state: the activity, the
 * counter that makes its ids, and the generation of the linger timer (a timer
 * that is cleared is one whose generation has moved on).
 */
export const ActivityHook = Schema.Struct({
  activity: Schema.NullOr(Activity),
  seq: Schema.Number,
  timer: Schema.Number
})
export type ActivityHook = typeof ActivityHook.Type

export const activityHookInit = (): ActivityHook => ({ activity: null, seq: 0, timer: 0 })

/** A linger timer to start after `succeed`: run `LingerCommand.make({ ms, timer })`. */
export interface ActivityLinger {
  readonly ms: number
  readonly timer: number
}

const patched = (activity: Activity | null, patch: Partial<ActivityInput> | undefined): Activity | null =>
  activity === null ? null : ({ ...activity, ...patch } as Activity)

/**
 * `useLiveActivity` as functions over the state the caller keeps in its
 * Model, so every call is a plain state change the caller's `update` makes:
 *
 * ```ts
 * ClickedStart: ($) => {
 *   const [state] = liveActivity.start($.model.hook, { title: "Uploading" })
 *   return $.evolve({ hook: () => state })
 * },
 * ClickedSucceed: ($) => {
 *   const [state, linger] = liveActivity.succeed($.model.hook, undefined, 2000)
 *   return $.evolve({ hook: () => state }).run(Linger.make(linger))
 * },
 * Lingered: ($, { timer }) => $.evolve({ hook: (s) => liveActivity.lingered(s, timer) })
 * ```
 *
 * `Linger` is `makeLingerCommand(name, (timer) => Message.Lingered({ timer }))`.
 * Each function returns the next state, as `useLiveActivity`'s setters do;
 * `start` also returns the new id and `succeed` the timer to run.
 */
export const liveActivity = {
  /** `start(input)`: a running activity, with the next id. Clears a linger timer. */
  start: (state: ActivityHook, input: ActivityInput): readonly [ActivityHook, string] => {
    const seq = state.seq + 1
    const id = `activity-${seq}`
    return [
      { activity: { progress: null, ...input, id, phase: "running" } as Activity, seq, timer: state.timer + 1 },
      id
    ]
  },
  /** `update(patch)`: changes the running activity, if there is one. */
  update: (state: ActivityHook, patch: Partial<ActivityInput>): ActivityHook =>
    state.activity === null ? state : { ...state, activity: patched(state.activity, patch) },
  /** `dismiss()`: clears the linger timer and the activity. */
  dismiss: (state: ActivityHook): ActivityHook => ({ ...state, activity: null, timer: state.timer + 1 }),
  /**
   * `succeed(patch)`: marks it done at full progress, and returns the linger
   * timer that clears it after `linger` ms (2000 by default).
   */
  succeed: (
    state: ActivityHook,
    patch?: Partial<ActivityInput>,
    linger = 2000
  ): readonly [ActivityHook, ActivityLinger] => {
    const activity = state.activity === null
      ? null
      : ({ ...state.activity, ...patch, phase: "success", progress: 1 } as Activity)
    const timer = state.timer + 1
    return [{ ...state, activity, timer }, { ms: linger, timer }]
  },
  /** `fail(patch, action)`: marks it failed, with an optional action button, and clears the linger timer. */
  fail: (
    state: ActivityHook,
    patch?: Partial<ActivityInput>,
    action?: { readonly label: string }
  ): ActivityHook => ({
    ...state,
    timer: state.timer + 1,
    // `{ ...prev, ...patch, phase: "error", action }`: a failure without an action drops the old one.
    activity: state.activity === null
      ? null
      : (() => {
        const { action: _previous, ...rest } = state.activity as Activity
        return { ...rest, ...patch, phase: "error", ...(action === undefined ? {} : { action }) } as Activity
      })()
  }),
  /** The linger timer ran out: clears the activity unless something cleared the timer first. */
  lingered: (state: ActivityHook, timer: number): ActivityHook =>
    timer === state.timer ? { ...state, activity: null } : state
}

/**
 * The linger timer's Command: sleeps `ms`, then sends the caller's message for
 * the timer. Build it once at module level with the caller's message.
 */
export const makeLingerCommand = <A>(name: string, toMessage: (timer: number) => A) =>
  Command.make(name, { args: { ms: Schema.Number, timer: Schema.Number } }, ({ ms, timer }: ActivityLinger) =>
    Effect.sleep(ms).pipe(Effect.as(toMessage(timer)))) as any as {
      readonly make: (linger: ActivityLinger) => any
    }
