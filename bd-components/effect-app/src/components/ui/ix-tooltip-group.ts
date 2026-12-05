import { animate, type AnimationPlaybackControls } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, reducedMotion } from "@/lib/motion"
import { attachLayout, layoutMotion, type LayoutHandle } from "./_motion-layout"
import { behavior, freeze } from "./_motion-overlay"

const LEAVE = [0.4, 0, 1, 1] as const
const RISE = { type: "spring", stiffness: 560, damping: 34, mass: 0.6 } as const
const WARM = { type: "spring", stiffness: 900, damping: 48, mass: 0.5 } as const
const GLIDE = { type: "spring", stiffness: 520, damping: 40, mass: 0.75 } as const
const SWAP = { type: "spring", stiffness: 700, damping: 44, mass: 0.5 } as const

// -----------------------------------------------------------------------------
// The store: shared warm-up timing, outside any component, as in the original
// -----------------------------------------------------------------------------

type Timer = ReturnType<typeof setTimeout> | null

export interface TooltipTiming {
  openDelay: number
  closeDelay: number
  skipDelay: number
}

const stop = (t: Timer): Timer => {
  if (t !== null) clearTimeout(t)
  return null
}

let groups = 0

interface TooltipStore {
  readonly seat: string
  readonly timing: TooltipTiming
  subscribe: (fn: () => void) => () => void
  getActive: () => string | null
  getWarm: () => boolean
  getSkipped: () => boolean
  getTravel: () => number
  open: (id: string, immediate: boolean, x?: number) => void
  close: (id: string, immediate: boolean) => void
  dismiss: (id: string) => void
  unblock: (id: string) => void
  reset: () => void
  dispose: () => void
}

const createTooltipStore = (timing: TooltipTiming): TooltipStore => {
  const listeners = new Set<() => void>()
  let active: string | null = null
  let pending: string | null = null
  let blocked: string | null = null
  let warm = false
  let skipped = false
  let lastX: number | null = null
  let travel = 0
  let openTimer: Timer = null
  let closeTimer: Timer = null
  let coolTimer: Timer = null

  const notify = () => {
    for (const fn of Array.from(listeners)) fn()
  }
  const setActive = (next: string | null) => {
    if (active === next) return
    if (next !== null) {
      skipped = warm
      warm = true
    }
    active = next
    notify()
  }
  const cool = () => {
    coolTimer = stop(coolTimer)
    const { skipDelay } = timing
    if (skipDelay <= 0) {
      if (warm) {
        warm = false
        notify()
      }
      return
    }
    coolTimer = setTimeout(() => {
      coolTimer = null
      warm = false
      notify()
    }, skipDelay)
  }

  groups += 1
  const seat = `tooltip-seat-${groups}`

  return {
    seat,
    timing,
    subscribe(fn) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    getActive: () => active,
    getWarm: () => warm,
    getSkipped: () => skipped,
    getTravel: () => travel,
    open(id, immediate, x) {
      if (blocked === id) return
      closeTimer = stop(closeTimer)
      coolTimer = stop(coolTimer)
      if (active === id) {
        openTimer = stop(openTimer)
        pending = null
        return
      }
      const arrive = () => {
        travel = lastX !== null && x !== undefined ? Math.sign(x - lastX) : 0
        lastX = x ?? null
        setActive(id)
      }
      if (immediate || warm) {
        openTimer = stop(openTimer)
        pending = null
        arrive()
        return
      }
      openTimer = stop(openTimer)
      pending = id
      openTimer = setTimeout(() => {
        openTimer = null
        pending = null
        arrive()
      }, timing.openDelay)
    },
    close(id, immediate) {
      if (pending === id) {
        openTimer = stop(openTimer)
        pending = null
      }
      if (active !== id) return
      closeTimer = stop(closeTimer)
      const finish = () => {
        closeTimer = null
        setActive(null)
        cool()
      }
      if (immediate || timing.closeDelay <= 0) {
        finish()
        return
      }
      closeTimer = setTimeout(finish, timing.closeDelay)
    },
    dismiss(id) {
      blocked = id
      openTimer = stop(openTimer)
      closeTimer = stop(closeTimer)
      coolTimer = stop(coolTimer)
      pending = null
      const wasWarm = warm
      warm = false
      if (active === id) setActive(null)
      else if (wasWarm) notify()
    },
    unblock(id) {
      if (blocked === id) blocked = null
    },
    reset() {
      openTimer = stop(openTimer)
      closeTimer = stop(closeTimer)
      coolTimer = stop(coolTimer)
      pending = null
      blocked = null
      lastX = null
      travel = 0
      const wasWarm = warm
      warm = false
      if (active !== null) setActive(null)
      else if (wasWarm) notify()
    },
    dispose() {
      openTimer = stop(openTimer)
      closeTimer = stop(closeTimer)
      coolTimer = stop(coolTimer)
      listeners.clear()
    }
  }
}

// Group stores by group id: a tooltip inside a group finds its store here.
const groupStores = new Map<string, TooltipStore>()
const groupStore = (id: string, timing: TooltipTiming): TooltipStore => {
  let store = groupStores.get(id)
  if (store === undefined) {
    store = createTooltipStore({ ...timing })
    groupStores.set(id, store)
  }
  return store
}

const dismissOnBlur = (store: TooltipStore): (() => void) => {
  const bail = () => store.reset()
  const onVisibility = () => {
    if (document.hidden) store.reset()
  }
  window.addEventListener("blur", bail)
  document.addEventListener("visibilitychange", onVisibility)
  return () => {
    window.removeEventListener("blur", bail)
    document.removeEventListener("visibilitychange", onVisibility)
  }
}

const isKeyboardFocus = (el: HTMLElement) => {
  try {
    return el.matches(":focus-visible")
  } catch {
    return true
  }
}

// -----------------------------------------------------------------------------
// The group
// -----------------------------------------------------------------------------

const GroupMessage = UiSchema.TaggedEnum({
  Warm: { warm: Schema.Boolean }
})

export const TooltipGroupEvents = UiSchema.TaggedEnum({
  WarmChanged: { warm: Schema.Boolean }
})

/** On the group's root: the timing, the blur reset, and the warm flag reported out. */
const GroupEffects = behavior(
  "IxTooltipGroupEffects",
  { group: Schema.String, openDelay: Schema.Number, closeDelay: Schema.Number, skipDelay: Schema.Number },
  ({ args, send }) => {
    const store = groupStore(args.group, args)
    const undoBlur = dismissOnBlur(store)
    let reported: boolean | undefined
    const report = () => {
      const warm = store.getWarm()
      if (reported === warm) return
      reported = warm
      send(GroupMessage.Warm({ warm }))
    }
    const unsubscribe = store.subscribe(report)
    report()
    const cleanup = (() => {
      unsubscribe()
      undoBlur()
      store.dispose()
      groupStores.delete(args.group)
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      store.timing.openDelay = next.openDelay
      store.timing.closeDelay = next.closeDelay
      store.timing.skipDelay = next.skipDelay
    }
    return cleanup
  },
  { restart: "update" }
)

const GroupState = Html.component({
  name: "IxTooltipGroup",
  props: Schema.Struct({
    group: Schema.String,
    openDelay: Schema.Number,
    closeDelay: Schema.Number,
    skipDelay: Schema.Number
  }),
  model: Schema.Struct({ warm: Schema.Boolean }),
  message: GroupMessage,
  events: TooltipGroupEvents
}).make({
  init: () => ({ warm: false }),
  update: {
    Warm: ($, { warm }) => $.evolve({ warm }).emit(TooltipGroupEvents.WarmChanged({ warm }))
  },
  parts: (p) => ({
    root: p.part((b: any) =>
      b.onMount(
        GroupEffects({
          group: p.props.group,
          openDelay: p.props.openDelay,
          closeDelay: p.props.closeDelay,
          skipDelay: p.props.skipDelay
        }).pipe(Mount.map((message: unknown) => message))
      )
    )
  })
})

// -----------------------------------------------------------------------------
// One tooltip
// -----------------------------------------------------------------------------

const TipMessage = UiSchema.TaggedEnum({
  Sync: { open: Schema.Boolean, skipped: Schema.Boolean, travel: Schema.Number },
  Shown: {},
  Exited: {}
})

/**
 * `useTooltip` on the trigger (the wrapper's first element): pointer, focus
 * and Escape handlers into the store, `aria-describedby`, closing on unmount
 * or when disabled, and, outside a group, the blur reset. The store's changes
 * come back as `Sync`.
 */
const TipEffects = behavior(
  "IxTooltipEffects",
  {
    tooltipId: Schema.String,
    group: Schema.String,
    disabled: Schema.Boolean,
    openDelay: Schema.Number,
    closeDelay: Schema.Number,
    skipDelay: Schema.Number
  },
  ({ node: wrap, args, send }) => {
    const trigger = wrap.firstElementChild as HTMLElement
    const solo = args.group === ""
    const store = solo ? createTooltipStore({ ...args }) : groupStore(args.group, args)
    const id = args.tooltipId
    let disabled = args.disabled
    let lastSent = ""
    const sync = () => {
      const open = store.getActive() === id
      const skipped = store.getSkipped()
      const travel = store.getTravel()
      const key = `${open}|${skipped}|${travel}`
      if (key === lastSent) return
      lastSent = key
      if (trigger) {
        if (open) trigger.setAttribute("aria-describedby", id)
        else trigger.removeAttribute("aria-describedby")
      }
      send(TipMessage.Sync({ open, skipped, travel }))
    }
    const unsubscribe = store.subscribe(sync)
    const undoBlur = solo ? dismissOnBlur(store) : undefined

    const onEnter = (event: PointerEvent) => {
      if (!disabled) store.open(id, false, event.clientX)
    }
    const onLeave = () => {
      store.unblock(id)
      store.close(id, false)
    }
    const onDown = () => store.dismiss(id)
    const onCancel = () => {
      store.unblock(id)
      store.close(id, true)
    }
    const onFocus = () => {
      if (disabled) return
      if (!isKeyboardFocus(trigger)) return
      store.open(id, true)
    }
    const onBlur = () => {
      store.unblock(id)
      store.close(id, true)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") store.dismiss(id)
    }
    trigger?.addEventListener("pointerenter", onEnter)
    trigger?.addEventListener("pointerleave", onLeave)
    trigger?.addEventListener("pointerdown", onDown)
    trigger?.addEventListener("pointercancel", onCancel)
    trigger?.addEventListener("focusin", onFocus)
    trigger?.addEventListener("focusout", onBlur)
    trigger?.addEventListener("keydown", onKey)
    if (disabled) store.close(id, true)

    const cleanup = (() => {
      trigger?.removeEventListener("pointerenter", onEnter)
      trigger?.removeEventListener("pointerleave", onLeave)
      trigger?.removeEventListener("pointerdown", onDown)
      trigger?.removeEventListener("pointercancel", onCancel)
      trigger?.removeEventListener("focusin", onFocus)
      trigger?.removeEventListener("focusout", onBlur)
      trigger?.removeEventListener("keydown", onKey)
      unsubscribe()
      undoBlur?.()
      store.close(id, true)
      if (solo) store.dispose()
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      const was = disabled
      disabled = next.disabled
      store.timing.openDelay = next.openDelay
      store.timing.closeDelay = next.closeDelay
      store.timing.skipDelay = next.skipDelay
      if (disabled && !was) store.close(id, true)
    }
    return cleanup
  },
  { restart: "update" }
)

/** Hover and focus move the bubble between triggers: read the boxes before they are handled. */
const GLIDE_EVENTS = ["pointerover", "pointerout", "focusin", "keydown", "click"] as const

/**
 * The tooltip element: `AnimatePresence`'s enter and exit, and the shared
 * layout (`layoutId` = the group's seat) through motion's projection: the
 * bubble glides from the previous tooltip's box and crossfades with it.
 */
const TipElement = behavior(
  "IxTooltipElement",
  {
    present: Schema.Boolean,
    reduced: Schema.Boolean,
    skipped: Schema.Boolean,
    seat: Schema.String,
    lift: Schema.Number,
    originY: Schema.Number
  },
  ({ node, args, send }) => {
    let current = args
    let last: typeof args | undefined
    let controls: AnimationPlaybackControls | undefined
    let layout: LayoutHandle | undefined
    let generation = 0

    const enter = (first: boolean) => {
      generation++
      controls?.stop()
      const rest = { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }
      if (current.reduced) {
        controls = animate(node, rest, { duration: 0 } as never)
        return
      }
      if (first) {
        animate(
          node,
          current.skipped
            ? { opacity: 0, scale: 1, y: 0, filter: "blur(0px)" }
            : { opacity: 0, scale: 0.9, y: current.lift, filter: "blur(4px)" },
          { duration: 0 } as never
        )
      }
      controls = animate(node, rest, (current.skipped ? WARM : RISE) as never)
    }
    const exit = () => {
      const id = ++generation
      controls?.stop()
      if (current.reduced) {
        controls = animate(node, { opacity: 0 }, { duration: 0 } as never)
      } else {
        controls = animate(
          node,
          { opacity: 0, scale: 0.96, y: current.lift * 0.35, filter: "blur(2px)" },
          { duration: 0.12, ease: LEAVE } as never
        )
      }
      controls.finished.then(
        () => {
          if (id === generation) send(TipMessage.Exited())
        },
        () => undefined
      )
    }

    send(TipMessage.Shown())
    if (args.present) enter(true)
    else exit()
    last = args
    // After the first `animate`: the projection shares the element's visual element.
    if (!args.reduced) {
      layout = attachLayout(node, { layoutId: args.seat, layoutTransition: GLIDE, events: GLIDE_EVENTS })
      if (!args.present) layout.setPresent(false)
    }

    const cleanup = (() => {
      generation++
      controls?.stop()
      layout?.dispose()
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      const previous = last
      last = next
      current = next
      if (previous === undefined) return
      if (previous.present && !next.present) {
        exit()
        layout?.setPresent(false)
      } else if (!previous.present && next.present) {
        layout?.setPresent(true)
        enter(false)
        send(TipMessage.Shown())
      }
    }
    return cleanup
  },
  { restart: "update" }
)

const TipState = Html.component({
  name: "IxTooltip",
  props: Schema.Struct({
    tooltipId: Schema.String,
    group: Schema.String,
    disabled: Schema.Boolean,
    openDelay: Schema.Number,
    closeDelay: Schema.Number,
    skipDelay: Schema.Number,
    side: Schema.String,
    seat: Schema.String
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    skipped: Schema.Boolean,
    travel: Schema.Number,
    shown: Schema.Boolean,
    session: Schema.Number
  }),
  message: TipMessage
}).make({
  init: () => ({ open: false, skipped: false, travel: 0, shown: false, session: 0 }),
  update: {
    Sync: ($, { open, skipped, travel }) =>
      $.evolve({
        open,
        skipped,
        travel,
        session: open && !$.model.open && !$.model.shown ? $.model.session + 1 : $.model.session
      }),
    Shown: ($) => ($.model.shown ? $.model : $.evolve({ shown: true })),
    Exited: ($) => ($.model.open ? $.model : $.evolve({ shown: false }))
  },
  parts: (p, model) => {
    // What the element was made of: the store's `skipped` and `travel` when it opened.
    const snap = freeze(`${p.props.tooltipId}-${model.session}`, "tip", () => ({
      skipped: `${model.skipped}`,
      travel: `${model.travel}`
    }))
    const skipped = snap.skipped === "true"
    return {
      open: model.open,
      skipped,
      travel: Number(snap.travel),
      session: model.session,
      rendered: model.open || model.shown,
      root: p.part((b: any) =>
        b.onMount(
          TipEffects({
            tooltipId: p.props.tooltipId,
            group: p.props.group,
            disabled: p.props.disabled,
            openDelay: p.props.openDelay,
            closeDelay: p.props.closeDelay,
            skipDelay: p.props.skipDelay
          }).pipe(Mount.map((message: unknown) => message))
        )
      ),
      tip: p.part((b: any) =>
        b.onMount(
          TipElement({
            present: model.open,
            reduced: reducedMotion(),
            skipped,
            seat: p.props.seat,
            lift: p.props.side === "top" ? 7 : -7,
            originY: p.props.side === "top" ? 1 : 0
          }).pipe(Mount.map((message: unknown) => message))
        )
      )
    }
  }
})

export interface TooltipOptions<M> {
  /** Tells two tooltips in one view apart. */
  readonly key?: string | undefined
  readonly label: any
  /** The trigger: one element. */
  readonly children: any
  readonly side?: "top" | "bottom" | undefined
  readonly disabled?: boolean | undefined
  readonly openDelay?: number | undefined
  readonly closeDelay?: number | undefined
  readonly skipDelay?: number | undefined
  readonly className?: string | undefined
  readonly contentClassName?: string | undefined
  /** @internal The id of the group this tooltip sits in. */
  readonly group?: string | undefined
  readonly _m?: M | undefined
}

/**
 * A tooltip on its trigger. Inside a `TooltipGroup` it shares the warm-up
 * timing and the bubble glides between triggers.
 */
export const Tooltip = <M>(h: Html.H<M>, options: TooltipOptions<M>) => {
  const uid = h.id("ix-tooltip", options.key)
  const tooltipId = `tt-${uid}`
  const side = options.side ?? "top"
  const reduced = reducedMotion()
  const group = options.group ?? ""
  const openDelay = options.openDelay ?? 200
  const closeDelay = options.closeDelay ?? 120
  const skipDelay = options.skipDelay ?? 400
  const contentClassName = options.contentClassName ?? ""
  const className = options.className ?? ""
  return TipState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      tooltipId,
      group,
      disabled: options.disabled ?? false,
      openDelay,
      closeDelay,
      skipDelay,
      side,
      seat: group === "" ? `tooltip-seat-${uid}` : group
    },
    view: (parts: any) => {
      const open: boolean = parts.open
      const skipped: boolean = parts.skipped
      const travel: number = parts.travel
      const lift = side === "top" ? 7 : -7
      const container = {
        initial: reduced
          ? (false as const)
          : skipped
          ? { opacity: 0, scale: 1, y: 0, filter: "blur(0px)" }
          : { opacity: 0, scale: 0.9, y: lift, filter: "blur(4px)" },
        animate: { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }
      }
      const labelSpec = {
        initial: reduced
          ? (false as const)
          : skipped
          ? { opacity: 0, x: travel * 14, y: 0 }
          : { opacity: 0, x: 0, y: 9 },
        animate: { opacity: 1, x: 0, y: 0 },
        transition: reduced ? { duration: 0 } : SWAP
      }
      return parts.root(h.span.attr("class", `relative inline-flex ${className}`)).children(
        options.children as any,
        h.span
          .attr("aria-hidden", `${!open}`)
          .attr("class", "pointer-events-none absolute left-1/2 z-50 flex w-0 justify-center")
          .style(side === "top" ? { bottom: "calc(100% + 7px)" } : { top: "calc(100% + 7px)" })
          .children(
            parts.rendered
              ? parts.tip(
                h.span
                  .key(`${uid}-${parts.session}`)
                  .attr("role", "tooltip")
                  .attr("id", tooltipId)
                  .attr(
                    "class",
                    `relative w-max max-w-[13.75rem] shrink-0 overflow-hidden rounded-md px-2 py-1 text-[0.7188rem] font-medium leading-snug text-card-foreground ${contentClassName}`
                  )
                  .style({
                    transformOrigin: side === "top" ? "50% 100%" : "50% 0%",
                    ...firstStyle(container)
                  })
              ).children(
                h.span
                  .attr("aria-hidden", "true")
                  .attr("class", "absolute inset-0 rounded-md border border-border bg-card shadow-lg")
                  .onMount(layoutMotion({ layout: !reduced, layoutTransition: reduced ? { duration: 0 } : GLIDE, events: GLIDE_EVENTS })),
                h.span
                  .attr("class", "relative block whitespace-nowrap")
                  .style(firstStyle(labelSpec))
                  .onMount(layoutMotion({ ...labelSpec, layout: reduced ? false : "position", events: GLIDE_EVENTS }))
                  .children(options.label as any)
              )
              : null
          )
      )
    }
  } as any)
}

export interface TooltipGroupOptions<M> {
  readonly key?: string | undefined
  /** Builds the group's tooltips; each one made with the given function shares the group. */
  readonly children: (tooltip: (options: TooltipOptions<M>) => any) => any
  readonly openDelay?: number | undefined
  readonly closeDelay?: number | undefined
  readonly skipDelay?: number | undefined
  readonly onWarmChange?: ((warm: boolean) => M | undefined) | undefined
  readonly className?: string | undefined
}

/**
 * Tooltips that share warm-up timing: once one has shown, the next opens at
 * once, and the bubble glides from trigger to trigger.
 */
export const TooltipGroup = <M>(h: Html.H<M>, options: TooltipGroupOptions<M>) => {
  const uid = h.id("ix-tooltip-group", options.key)
  const openDelay = options.openDelay ?? 200
  const closeDelay = options.closeDelay ?? 120
  const skipDelay = options.skipDelay ?? 400
  return GroupState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { group: uid, openDelay, closeDelay, skipDelay },
    onEmit: { WarmChanged: ({ warm }: { warm: boolean }) => options.onWarmChange?.(warm) },
    view: (parts: any) =>
      parts.root(h.div.attr("class", options.className ? options.className : "contents")).children(
        options.children((tooltip) => Tooltip(h, { ...tooltip, group: uid }))
      )
  } as any)
}
