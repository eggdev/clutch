import { animate, type AnimationPlaybackControls } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, reducedMotion } from "@/lib/motion"
import { behavior, clamp } from "./_motion-overlay"

const EASE = [0.23, 1, 0.32, 1] as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const RADIUS = 11
const MIN_W = 160
const MIN_H = 88

export type PopoverSide = "top" | "right" | "bottom" | "left"
export type PopoverAlign = "start" | "center" | "end"

const SideSchema = Schema.Literals(["top", "right", "bottom", "left"])
const AlignSchema = Schema.Literals(["start", "center", "end"])

const FLIP = { top: "bottom", bottom: "top", left: "right", right: "left" } as const satisfies Record<PopoverSide, PopoverSide>

const ARROW_EDGE = {
  bottom: "border-t border-l",
  top: "border-b border-r",
  right: "border-b border-l",
  left: "border-t border-r"
} as const satisfies Record<PopoverSide, string>

const FROM = {
  top: { y: 6 },
  bottom: { y: -6 },
  left: { x: 6 },
  right: { x: -6 }
} as const satisfies Record<PopoverSide, { x?: number; y?: number }>

const PopoverMessage = UiSchema.TaggedEnum({
  Toggled: {},
  CloseRequested: {},
  Resolved: { side: SideSchema },
  Shown: {},
  Exited: {}
})

export const PopoverEvents = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean }
})

/**
 * `usePopover` and the dismissal around it, on the floating wrapper, whose
 * child is the panel (arrow first, then the content): it measures the anchor
 * (the trigger just before the wrapper) and places the panel on a side with
 * room, keeps it placed while things scroll and resize, focuses it, closes on
 * a press outside, on Escape and when focus leaves, and runs the enter and
 * exit animations.
 */
const PopoverEffects = behavior(
  "IxPopoverEffects",
  {
    present: Schema.Boolean,
    side: SideSchema,
    align: AlignSchema,
    offset: Schema.Number,
    padding: Schema.Number,
    arrowSize: Schema.Number,
    boundary: Schema.String,
    reduced: Schema.Boolean,
    resolved: SideSchema
  },
  ({ node: wrap, args, send }) => {
    const panel = wrap.children[0] as HTMLElement
    const arrow = panel.children[0] as HTMLElement | undefined
    const content = panel.children[1] as HTMLElement | undefined
    const anchor = wrap.previousElementSibling as HTMLElement
    let current = args
    let last: typeof args | undefined
    let resolved = args.resolved

    const update = () => {
      const { side, align, offset, padding, arrowSize } = current
      panel.style.maxWidth = ""
      if (content) content.style.maxHeight = ""

      const a = anchor.getBoundingClientRect()
      const boundary = current.boundary === "" ? null : document.querySelector(current.boundary)
      const b = boundary?.getBoundingClientRect() ?? null
      const vw = document.documentElement.clientWidth
      const vh = document.documentElement.clientHeight

      const left = b ? Math.max(padding, b.left + padding) : padding
      const top = b ? Math.max(padding, b.top + padding) : padding
      const right = b ? Math.min(vw - padding, b.right - padding) : vw - padding
      const bottom = b ? Math.min(vh - padding, b.bottom - padding) : vh - padding

      panel.style.maxWidth = `${Math.max(MIN_W, right - left)}px`

      const room = {
        top: a.top - top - offset,
        bottom: bottom - a.bottom - offset,
        left: a.left - left - offset,
        right: right - a.right - offset
      } satisfies Record<PopoverSide, number>

      let next: PopoverSide = side
      const wanted = next === "top" || next === "bottom" ? panel.offsetHeight : panel.offsetWidth
      if (room[next] < wanted && room[FLIP[next]] > room[next]) next = FLIP[next]

      const horizontal = next === "top" || next === "bottom"
      if (!horizontal) {
        panel.style.maxWidth = `${Math.max(MIN_W, Math.min(right - left, room[next]))}px`
      }
      if (content) {
        const chrome = panel.offsetHeight - content.offsetHeight
        const allowed = horizontal ? room[next] : bottom - top
        content.style.maxHeight = `${Math.max(MIN_H, allowed - chrome)}px`
      }

      const w = panel.offsetWidth
      const h = panel.offsetHeight

      let x: number
      let y: number
      if (horizontal) {
        y = next === "top" ? a.top - offset - h : a.bottom + offset
        x = align === "start" ? a.left : align === "end" ? a.right - w : a.left + (a.width - w) / 2
      } else {
        x = next === "left" ? a.left - offset - w : a.right + offset
        y = align === "start" ? a.top : align === "end" ? a.bottom - h : a.top + (a.height - h) / 2
      }
      x = clamp(x, left, right - w)
      y = clamp(y, top, bottom - h)

      const base = wrap.getBoundingClientRect()
      const originX = base.left - (parseFloat(wrap.style.left) || 0)
      const originY = base.top - (parseFloat(wrap.style.top) || 0)
      wrap.style.left = `${Math.round(x - originX)}px`
      wrap.style.top = `${Math.round(y - originY)}px`

      const half = arrowSize / 2
      const point = horizontal
        ? clamp(a.left + a.width / 2 - x, RADIUS + half, w - RADIUS - half)
        : clamp(a.top + a.height / 2 - y, RADIUS + half, h - RADIUS - half)

      panel.style.transformOrigin = horizontal
        ? `${Math.round(point)}px ${next === "top" ? h : 0}px`
        : `${next === "left" ? w : 0}px ${Math.round(point)}px`

      if (arrow) {
        if (horizontal) {
          arrow.style.left = `${Math.round(point - half)}px`
          arrow.style.top = `${Math.round(next === "top" ? h - half : -half)}px`
        } else {
          arrow.style.top = `${Math.round(point - half)}px`
          arrow.style.left = `${Math.round(next === "left" ? w - half : -half)}px`
        }
      }

      if (resolved !== next) {
        resolved = next
        send(PopoverMessage.Resolved({ side: next }))
      }
    }

    // --- dismissal and blur ---
    const onBlur = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (!(next instanceof Node)) return
      if (panel.contains(next) || anchor.contains(next)) return
      send(PopoverMessage.CloseRequested())
    }
    wrap.addEventListener("focusout", onBlur)

    // --- animations ---
    let running: AnimationPlaybackControls | undefined
    let generation = 0
    const enter = (withInitial: boolean) => {
      generation++
      running?.stop()
      if (withInitial) {
        animate(
          panel,
          (current.reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, ...FROM[args.resolved] }) as never,
          { duration: 0 } as never
        )
      }
      running = animate(
        panel,
        { opacity: 1, scale: 1, x: 0, y: 0 } as never,
        (current.reduced ? { duration: 0 } : { ...CROSSFADE, opacity: { duration: 0.14, ease: EASE } }) as never
      )
    }
    const exit = () => {
      const id = ++generation
      running?.stop()
      const controls = animate(
        panel,
        (current.reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }) as never,
        (current.reduced ? { duration: 0.1 } : { duration: 0.13, ease: EASE }) as never
      )
      running = controls
      controls.finished.then(
        () => {
          if (id === generation) send(PopoverMessage.Exited())
        },
        () => undefined
      )
    }

    // --- effects with dependencies ---
    let undoPlace: (() => void) | undefined
    let undoDismiss: (() => void) | undefined

    const place = () => {
      update()
      let frame = 0
      const schedule = () => {
        if (frame) return
        frame = requestAnimationFrame(() => {
          frame = 0
          update()
        })
      }
      const observer = new ResizeObserver(schedule)
      observer.observe(anchor)
      if (content) observer.observe(content)
      window.addEventListener("scroll", schedule, true)
      window.addEventListener("resize", schedule)
      return () => {
        cancelAnimationFrame(frame)
        observer.disconnect()
        window.removeEventListener("scroll", schedule, true)
        window.removeEventListener("resize", schedule)
      }
    }

    const run = (prev: typeof args | undefined, next: typeof args) => {
      const openChanged = prev === undefined || prev.present !== next.present
      const placeChanged = openChanged || prev.side !== next.side || prev.align !== next.align ||
        prev.offset !== next.offset || prev.padding !== next.padding || prev.arrowSize !== next.arrowSize ||
        prev.boundary !== next.boundary
      if (placeChanged) {
        undoPlace?.()
        undoPlace = undefined
      }
      if (openChanged) {
        undoDismiss?.()
        undoDismiss = undefined
      }
      current = next
      if (placeChanged && next.present) undoPlace = place()
      if (openChanged && next.present) {
        panel.focus({ preventScroll: true })
        const onPointerDown = (event: PointerEvent) => {
          const target = event.target
          if (!(target instanceof Node)) return
          if (panel.contains(target) || anchor.contains(target)) return
          send(PopoverMessage.CloseRequested())
        }
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return
          event.stopPropagation()
          anchor.focus({ preventScroll: true })
          send(PopoverMessage.CloseRequested())
        }
        document.addEventListener("pointerdown", onPointerDown, true)
        document.addEventListener("keydown", onKeyDown, true)
        undoDismiss = () => {
          document.removeEventListener("pointerdown", onPointerDown, true)
          document.removeEventListener("keydown", onKeyDown, true)
        }
      }
      if (prev === undefined) {
        send(PopoverMessage.Shown())
        if (next.present) enter(true)
        else exit()
      } else if (openChanged) {
        if (next.present) enter(false)
        else exit()
      }
    }
    run(undefined, args)
    last = args

    const cleanup = (() => {
      generation++
      running?.stop()
      wrap.removeEventListener("focusout", onBlur)
      undoPlace?.()
      undoDismiss?.()
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      const previous = last
      last = next
      run(previous, next)
    }
    return cleanup
  },
  { restart: "update" }
)

const PopoverState = Html.component({
  name: "IxPopover",
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.Boolean,
    side: SideSchema,
    align: AlignSchema,
    offset: Schema.Number,
    padding: Schema.Number,
    arrowSize: Schema.Number,
    boundary: Schema.String
  }),
  model: Schema.Struct({ internal: Schema.Boolean, resolved: SideSchema, shown: Schema.Boolean }),
  message: PopoverMessage,
  events: PopoverEvents
}).make({
  init: ($) => ({
    internal: $.props.defaultOpen,
    resolved: $.props.side,
    shown: $.props.open ?? $.props.defaultOpen
  }),
  update: {
    Toggled: ($) => {
      const open = $.props.open ?? $.model.internal
      return $.evolve({ internal: !open }).emit(PopoverEvents.OpenChanged({ open: !open }))
    },
    CloseRequested: ($) => $.evolve({ internal: false }).emit(PopoverEvents.OpenChanged({ open: false })),
    Resolved: ($, { side }) => $.evolve({ resolved: side }),
    Shown: ($) => $.evolve({ shown: true }),
    Exited: ($) => $.evolve({ shown: false })
  },
  parts: (p, model) => {
    const open = p.props.open ?? model.internal
    return {
      open,
      resolved: model.resolved,
      rendered: open || model.shown,
      root: p.part((b: any) => b),
      trigger: p.part((b: any) => b.on("click", PopoverMessage.Toggled())),
      floating: p.part((b: any) =>
        b.onMount(
          PopoverEffects({
            present: open,
            side: p.props.side,
            align: p.props.align,
            offset: p.props.offset,
            padding: p.props.padding,
            arrowSize: p.props.arrowSize,
            boundary: p.props.boundary,
            reduced: reducedMotion(),
            resolved: model.resolved
          }).pipe(Mount.map((message: unknown) => message))
        )
      )
    }
  }
})

export interface PopoverOptions<M> {
  /** Tells two popovers in one view apart. */
  readonly key?: string | undefined
  readonly trigger: any
  readonly children?: any
  readonly label: string
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly side?: PopoverSide | undefined
  readonly align?: PopoverAlign | undefined
  readonly offset?: number | undefined
  readonly padding?: number | undefined
  readonly arrowSize?: number | undefined
  /** CSS selector of the element that bounds the popover. */
  readonly boundary?: string | undefined
  readonly triggerClassName?: string | undefined
  readonly className?: string | undefined
}

/**
 * A button that opens a floating panel with an arrow, placed on a side with
 * room, and dismissed by a press outside, Escape or focus leaving.
 */
export const Popover = <M>(h: Html.H<M>, options: PopoverOptions<M>) => {
  const uid = h.id("ix-popover", options.key)
  const reduced = reducedMotion()
  const arrowSize = options.arrowSize ?? 9
  const triggerClassName = options.triggerClassName ?? ""
  const className = options.className ?? ""
  return PopoverState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.open === undefined ? {} : { open: options.open }),
      defaultOpen: options.defaultOpen ?? false,
      side: options.side ?? "bottom",
      align: options.align ?? "center",
      offset: options.offset ?? 10,
      padding: options.padding ?? 8,
      arrowSize,
      boundary: options.boundary ?? ""
    },
    onEmit: { OpenChanged: ({ open }: { open: boolean }) => options.onOpenChange?.(open) },
    view: (parts: any) => {
      const open: boolean = parts.open
      const at: PopoverSide = parts.resolved
      const initial = reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, ...FROM[at] }
      return parts.root(h.div.attr("class", "contents")).children(
        parts.trigger(
          h.button
            .attr("type", "button")
            .attr("aria-haspopup", "dialog")
            .attr("aria-expanded", `${open}`)
            .attr("aria-controls", open ? uid : undefined)
            .attr(
              "class",
              `inline-flex h-9 select-none items-center gap-2 rounded-md border border-border bg-card px-3 text-[0.8125rem] font-medium text-foreground outline-none transition-[border-color,box-shadow] duration-fast hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${triggerClassName}`
            )
        ).children(options.trigger),
        parts.rendered
          ? parts.floating(h.div.key("popover").attr("class", "fixed left-0 top-0 z-50")).children(
            h.div
              .attr("id", uid)
              .attr("role", "dialog")
              .attr("aria-label", options.label)
              .attr("tabindex", "-1")
              .attr(
                "class",
                `relative rounded-lg border border-border bg-card p-3 text-card-foreground shadow-lg focus-visible:outline-none ${className}`
              )
              .style(firstStyle({ initial }))
              .children(
                h.span
                  .attr("aria-hidden", "true")
                  .attr("class", `absolute block bg-card border-border ${ARROW_EDGE[at]}`)
                  .style({ width: `${arrowSize}px`, height: `${arrowSize}px`, transform: "rotate(45deg)" }),
                h.div
                  .attr("class", "relative overflow-y-auto overscroll-contain")
                  .children((options.children ?? null) as any)
              )
          )
          : null
      )
    }
  } as any)
}
