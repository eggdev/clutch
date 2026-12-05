import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"

const DISCLOSE = { type: "spring", stiffness: 190, damping: 30, mass: 1 } as const

const SMALL = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const

const INSTANT = { duration: 0 } as const

// Opaque above the last 2.25rem, then down to --veil-clear at the bottom edge: 0 hides the last line, 1 shows it.
const VEIL_MASK = "linear-gradient(to top, oklch(0 0 0 / var(--veil-clear, 0)), oklch(0 0 0) 2.25rem)"

type Metrics = { line: number; full: number }

const ShowMoreMessage = UiSchema.TaggedEnum({
  Measured: { line: Schema.Number, full: Schema.Number },
  Pressed: {}
})

export const ShowMoreEvents = UiSchema.TaggedEnum({
  ExpandedChange: { expanded: Schema.Boolean }
})

/** `useShowMore`'s layout effect: reads the line height and the full height of the content, and again on every resize. */
const Measure = behavior("IxShowMoreMeasure", { once: Schema.Boolean }, ({ node, send }) => {
  const read = () => {
    const styles = getComputedStyle(node)
    const parsed = Number.parseFloat(styles.lineHeight)
    const line = Number.isFinite(parsed) ? parsed : Number.parseFloat(styles.fontSize) * 1.5
    send(ShowMoreMessage.Measured({ line, full: node.scrollHeight }) as never)
  }
  read()
  const observer = new ResizeObserver(read)
  observer.observe(node)
  return () => observer.disconnect()
}, { restart: false })

/**
 * `press`: closing scrolls the region back to the top before the height
 * animates. The runtime may render the new state before or after this
 * listener runs, so a close that the render already applied in this task
 * counts too.
 */
const ScrollTop = behavior(
  "IxShowMoreScrollTop",
  { open: Schema.Boolean, regionId: Schema.String },
  ({ node, args }) => {
    let current = args
    let closedInTask = false
    const scroll = () => document.getElementById(current.regionId)?.scrollTo({ top: 0 })
    const onClick = () => {
      if (current.open || closedInTask) scroll()
    }
    node.addEventListener("click", onClick, { capture: true })
    return Object.assign(() => node.removeEventListener("click", onClick, { capture: true }), {
      update: (next: typeof args) => {
        if (current.open && !next.open) {
          closedInTask = true
          setTimeout(() => {
            closedInTask = false
          }, 0)
        }
        current = next
      }
    })
  },
  { restart: "update" }
)

const ShowMoreState = Html.component({
  name: "IxShowMore",
  props: Schema.Struct({
    uid: Schema.String,
    lines: Schema.Number,
    maxHeight: Schema.Number,
    expanded: Schema.optional(Schema.Boolean),
    defaultExpanded: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Struct({
    uncontrolled: Schema.Boolean,
    metrics: Schema.NullOr(Schema.Struct({ line: Schema.Number, full: Schema.Number }))
  }),
  message: ShowMoreMessage,
  events: ShowMoreEvents
}).make({
  init: ($) => ({ uncontrolled: $.props.defaultExpanded ?? false, metrics: null }),
  update: {
    Measured: ($, { line, full }) =>
      $.model.metrics !== null && $.model.metrics.line === line && $.model.metrics.full === full
        ? $.model
        : $.evolve({ metrics: { line, full } }),
    Pressed: ($) => {
      const expanded = $.props.expanded ?? $.model.uncontrolled
      const next = !expanded
      return ($.props.expanded === undefined ? $.evolve({ uncontrolled: next }) : $.evolve({}))
        .emit(ShowMoreEvents.ExpandedChange({ expanded: next }))
    }
  },
  parts: (p, model) => {
    const { lines, maxHeight } = p.props
    const expanded = p.props.expanded ?? model.uncontrolled
    const metrics = model.metrics
    const clamped = metrics ? metrics.line * lines : 0
    const expandable = metrics ? metrics.full - clamped > 1 : true
    const capped = metrics ? metrics.full > maxHeight : false
    const collapsedHeight = metrics ? Math.min(clamped, metrics.full) : null
    const fullHeight = metrics ? Math.min(metrics.full, maxHeight) : null
    const open = expanded && expandable
    return {
      expanded,
      open,
      expandable,
      capped,
      scrollable: open && capped,
      height: open ? fullHeight : collapsedHeight,
      collapsedHeight,
      fullHeight,
      /** `contentRef`: the element that holds the children. */
      content: p.part((b: any) => b.onMount(Measure({ once: true }))),
      /** The toggle: pressing it flips the state. */
      toggle: p.part((b: any) => b.on("click", ShowMoreMessage.Pressed())),
      /** The toggle's scroll reset. */
      toggleMount: (regionId: string) => ScrollTop({ open, regionId })
    }
  }
})

export interface ShowMoreOptions<M> {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly children: any
  readonly moreLabel?: string | undefined
  readonly lessLabel?: string | undefined
  readonly label?: string | undefined
  readonly lines?: number | undefined
  readonly maxHeight?: number | undefined
  readonly defaultExpanded?: boolean | undefined
  readonly expanded?: boolean | undefined
  readonly onExpandedChange?: ((expanded: boolean) => M | undefined) | undefined
  readonly className?: string | undefined
}

/** Text clamped to a few lines with a fade, opened and closed with a spring. */
export const ShowMore = <M>(h: Html.H<M>, options: ShowMoreOptions<M>) => {
  const {
    key,
    children,
    moreLabel = "Show more",
    lessLabel = "Show less",
    label = "Details",
    lines = 3,
    maxHeight = 320,
    className = ""
  } = options
  const uid = h.id("show-more", key)
  const regionId = h.id("show-more-region", key)
  const reduced = reducedMotion()

  return ShowMoreState(h, {
    key,
    props: {
      uid,
      lines,
      maxHeight,
      ...(options.expanded === undefined ? {} : { expanded: options.expanded }),
      ...(options.defaultExpanded === undefined ? {} : { defaultExpanded: options.defaultExpanded })
    },
    onEmit: { ExpandedChange: ({ expanded }: { expanded: boolean }) => options.onExpandedChange?.(expanded) },
    view: (s: any) => {
      const { open, height, expandable, capped, scrollable } = s
      const veiled = expandable && (!open || scrollable)
      const veil = veiled ? 0 : 1
      const region = {
        initial: false as const,
        animate: height === null ? { "--veil-clear": veil } : { height, "--veil-clear": veil },
        transition: reduced ? INSTANT : { ...DISCLOSE, "--veil-clear": SMALL }
      }
      const small = (name: string, o: { opacity?: number; rotate?: number }) => ({
        style: freeze(uid, name, () =>
          o.rotate !== undefined ? { transform: `rotate(${o.rotate}deg)` } : { opacity: String(o.opacity) }),
        mount: motion({
          initial: false,
          animate: o,
          transition: reduced ? INSTANT : SMALL
        })
      })
      const more = small("more", { opacity: open ? 0 : 1 })
      const less = small("less", { opacity: open ? 1 : 0 })
      const chevron = small("chevron", { rotate: open ? 180 : 0 })
      return h.div
        .attr("class", cn("text-[0.8438rem] leading-relaxed text-foreground", className))
        .children(
          h.div
            .key("region")
            .attr("id", regionId)
            .attr("role", scrollable ? "region" : undefined)
            .attr("aria-label", scrollable ? label : undefined)
            .attr("tabindex", scrollable ? "0" : undefined)
            .attr(
              "class",
              "overscroll-contain rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            )
            .style({
              ...freeze(uid, "region", () => ({
                "--veil-clear": String(veil),
                ...(height === null ? {} : { height: `${height}px` })
              })),
              maskImage: VEIL_MASK,
              maxHeight: height === null ? `${lines}lh` : undefined,
              overflowX: "hidden",
              overflowY: scrollable ? "auto" : "hidden",
              scrollbarGutter: capped ? "stable" : undefined
            })
            .onMount(motion(region))
            .children(s.content(h.div.key("content")).children(children)),
          h.div.attr("class", "mt-2 flex h-8 items-center").children(
            s.toggle(
              h.button
                .attrs({
                  type: "button",
                  "aria-expanded": String(open) as "true" | "false",
                  "aria-controls": regionId
                })
                .attr(
                  "class",
                  `inline-flex h-8 select-none items-center gap-2 rounded-md border border-border bg-card px-2.5 text-[0.7813rem] font-medium text-foreground outline-none transition-[border-color,box-shadow] duration-fast hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
                    expandable ? "" : "pointer-events-none invisible"
                  }`
                )
                .onMount(s.toggleMount(regionId))
            ).children(
              h.span.attr("class", "grid text-left").children(
                h.span
                  .key("more")
                  .attr("aria-hidden", String(open) as "true" | "false")
                  .attr("class", "col-start-1 row-start-1")
                  .style(more.style)
                  .onMount(more.mount)
                  .children(moreLabel),
                h.span
                  .key("less")
                  .attr("aria-hidden", String(!open) as "true" | "false")
                  .attr("class", "col-start-1 row-start-1")
                  .style(less.style)
                  .onMount(less.mount)
                  .children(lessLabel)
              ),
              h.svg
                .key("chevron")
                .attrs({
                  "aria-hidden": "true",
                  width: "12",
                  height: "12",
                  viewBox: "0 0 256 256",
                  fill: "none",
                  class: "text-muted-foreground"
                })
                .style(chevron.style)
                .onMount(chevron.mount)
                .children(
                  h.polyline.attrs({
                    points: "208 96 128 176 48 96",
                    stroke: "currentColor",
                    "stroke-width": "16",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round"
                  })
                )
            )
          )
        )
    }
  } as any)
}
