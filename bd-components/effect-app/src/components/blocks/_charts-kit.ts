// Shared by the chart blocks journey-flow, uptime-status, pivot-builder,
// choropleth-explorer, connected-scatter, horizon-chart and account-health:
// the card chrome, status colors and icons, a pointer-tracking behavior for
// charts drawn as one surface, a floating tooltip panel and small helpers.
import { Schema } from "effect"
import type { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { define, Icon } from "@/lib/icons"
import { reactTask } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import CircleAlertNode from "lucide/dist/esm/icons/circle-alert.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import CircleXNode from "lucide/dist/esm/icons/circle-x.js"
import TriangleAlertNode from "lucide/dist/esm/icons/triangle-alert.js"
import ArrowDownNode from "lucide/dist/esm/icons/arrow-down.js"
import ArrowLeftNode from "lucide/dist/esm/icons/arrow-left.js"
import BellNode from "lucide/dist/esm/icons/bell.js"
import DownloadNode from "lucide/dist/esm/icons/download.js"
import GlobeNode from "lucide/dist/esm/icons/globe.js"
import MessageSquareNode from "lucide/dist/esm/icons/message-square.js"
import PauseNode from "lucide/dist/esm/icons/pause.js"
import PlayNode from "lucide/dist/esm/icons/play.js"
import RotateCwNode from "lucide/dist/esm/icons/rotate-cw.js"
import ShuffleNode from "lucide/dist/esm/icons/shuffle.js"
import SparklesNode from "lucide/dist/esm/icons/sparkles.js"
import Trash2Node from "lucide/dist/esm/icons/trash-2.js"
import UsersNode from "lucide/dist/esm/icons/users.js"

export const CircleAlertIcon = define("circle-alert", CircleAlertNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const CircleXIcon = define("circle-x", CircleXNode)
export const TriangleAlertIcon = define("triangle-alert", TriangleAlertNode)
export const ArrowDownIcon = define("arrow-down", ArrowDownNode)
export const ArrowLeftIcon = define("arrow-left", ArrowLeftNode)
export const BellIcon = define("bell", BellNode)
export const DownloadIcon = define("download", DownloadNode)
export const GlobeIcon = define("globe", GlobeNode)
export const MessageSquareIcon = define("message-square", MessageSquareNode)
export const PauseIcon = define("pause", PauseNode)
export const PlayIcon = define("play", PlayNode)
export const RotateCwIcon = define("rotate-cw", RotateCwNode)
export const ShuffleIcon = define("shuffle", ShuffleNode)
export const SparklesIcon = define("sparkles", SparklesNode)
export const Trash2Icon = define("trash-2", Trash2Node)
export const UsersIcon = define("users", UsersNode)

// -----------------------------------------------------------------------------
// Status colors. The theme's success and warning tokens are fills, too dark for
// text, so the showcase's three inks are written out.
// -----------------------------------------------------------------------------

export type Status = "good" | "watch" | "risk"

/** Text and fill colors by status. */
export const ink: Record<Status, string> = {
  good: "oklch(0.87 0.17 152)",
  watch: "oklch(0.85 0.15 88)",
  risk: "oklch(0.8 0.12 45)"
}

export const inkClass: Record<Status, string> = {
  good: "text-[oklch(0.87_0.17_152)]",
  watch: "text-[oklch(0.85_0.15_88)]",
  risk: "text-[oklch(0.8_0.12_45)]"
}

export const statusLabel: Record<Status, string> = { good: "Good", watch: "Watch", risk: "At risk" }

/** The data hues the showcase draws with: blue, violet, pink, green and orange. */
export const hue = {
  blue: "oklch(0.7 0.17 245)",
  violet: "oklch(0.62 0.2 285)",
  pink: "oklch(0.7 0.2 350)",
  green: "oklch(0.78 0.2 152)",
  orange: "oklch(0.68 0.22 38)",
  sky: "oklch(0.78 0.12 245)"
} as const

/** A color at a share of full strength over whatever is behind it. */
export const tint = (color: string, percent: number) => `color-mix(in oklch, ${color} ${percent}%, transparent)`

// -----------------------------------------------------------------------------
// Numbers and text
// -----------------------------------------------------------------------------

export const MINUS = "−"

const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })

/** `3,030`, with a real minus sign. */
export const fmt = (n: number) => `${n < 0 ? MINUS : ""}${int.format(Math.abs(Math.round(n)))}`
export const fmtDec = (n: number, digits = 1) => `${n < 0 ? MINUS : ""}${Math.abs(n).toFixed(digits)}`
export const fmtPct = (n: number, digits = 1) => `${fmtDec(n, digits)}%`
export const fmtUsd = (n: number) => `${n < 0 ? MINUS : ""}$${int.format(Math.abs(Math.round(n)))}`
export const plural = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Seeded PRNG (mulberry32): the same seed always gives the same data. */
export const rng = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const weekdayMonthDay = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" })
export const fmtMonthDay = (d: Date) => monthDay.format(d)
export const fmtWeekdayMonthDay = (d: Date) => weekdayMonthDay.format(d)
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** The showcase's fixed "today": 31 October 2026. */
export const TODAY = new Date(2026, 9, 31)

// -----------------------------------------------------------------------------
// Card chrome
// -----------------------------------------------------------------------------

/** The block's outer card. */
export const Panel = <M>(h: Html.H<M>, o: { readonly labelledBy: string; readonly className?: string | undefined }) =>
  h.section
    .attr("aria-labelledby", o.labelledBy)
    .attr("class", cn("w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground", o.className))

export interface PanelHeaderOptions {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  /** An icon or other lead-in shown before the title. */
  readonly lead?: unknown
  readonly className?: string | undefined
  /** Replaces the title's default size and leading. */
  readonly titleClassName?: string | undefined
}

/** Title and subtitle on the left, controls on the right, over a divider. */
export const PanelHeader = <M>(h: Html.H<M>, o: PanelHeaderOptions, ...controls: ReadonlyArray<unknown>) =>
  h.header
    .attr("class", cn("flex items-center justify-between gap-6 border-b border-border px-5 py-4", o.className))
    .children(
      h.div
        .key("title")
        .attr("class", "flex min-w-0 items-start gap-3")
        .children(
          ...(o.lead === undefined ? [] : [o.lead as any]),
          h.div
            .key("text")
            .attr("class", "min-w-0")
            .children(
              h.h2.attr("id", o.id).attr("class", cn("text-base font-semibold leading-6 text-foreground", o.titleClassName)).children(o.title),
              h.p.attr("class", "text-sm leading-5 text-muted-foreground").children(o.subtitle)
            )
        ),
      controls.length === 0 ? "" : h.div.key("controls").attr("class", "flex shrink-0 items-center gap-3").children(...(controls as any[]))
    )

// -----------------------------------------------------------------------------
// Pointer tracking
// -----------------------------------------------------------------------------

/** Where the pointer is on a tracked surface, and what it is over. */
export interface TrackPoint {
  /** In pixels from the surface's top left. */
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  /** The `data-hit` of the nearest element under the pointer, inside the surface. */
  readonly hit: string | null
}

export interface PointerTrackOptions<Msg> {
  /** The message for the pointer at a point, or `undefined` to ignore it. */
  readonly move: (point: TrackPoint) => Msg | undefined
  /** The message when the pointer leaves the surface. */
  readonly leave: () => Msg
  /** The message for a click (a press that does not drag) at a point. */
  readonly click?: ((point: TrackPoint) => Msg | undefined) | undefined
}

/**
 * A behavior for charts drawn as one surface (a strip of bars, a stack of
 * rows): the pointer's position becomes a message, applied in a task after the
 * event as React renders continuous events (`reactTask`), and the next
 * discrete event flushes it first. A move that repeats the last message's
 * hit is dropped. Attach it to an HTML element:
 * `.onMount(Track({ on: "1" }))`.
 */
export const pointerTrack = <Msg>(name: string, options: PointerTrackOptions<Msg>) =>
  behavior<{ on: typeof Schema.String }, Msg>(
    name,
    { on: Schema.String },
    ({ node, send }) => {
      let lastKey = ""
      const point = (e: PointerEvent): TrackPoint => {
        const box = node.getBoundingClientRect()
        const target = e.target instanceof Element ? e.target.closest("[data-hit]") : null
        const hit = target !== null && node.contains(target) ? target.getAttribute("data-hit") : null
        return { x: e.clientX - box.left, y: e.clientY - box.top, width: box.width, height: box.height, hit }
      }
      const move = (e: PointerEvent) => {
        const p = point(e)
        const message = options.move(p)
        if (message === undefined) return
        const key = JSON.stringify(message)
        if (key === lastKey) return
        lastKey = key
        reactTask(() => send(message))
      }
      const leave = () => {
        lastKey = ""
        reactTask(() => send(options.leave()))
      }
      const click = (e: MouseEvent) => {
        if (options.click === undefined) return
        const message = options.click(point(e as PointerEvent))
        if (message !== undefined) send(message)
      }
      node.addEventListener("pointermove", move)
      node.addEventListener("pointerdown", move)
      node.addEventListener("pointerleave", leave)
      node.addEventListener("click", click)
      return () => {
        node.removeEventListener("pointermove", move)
        node.removeEventListener("pointerdown", move)
        node.removeEventListener("pointerleave", leave)
        node.removeEventListener("click", click)
      }
    },
    { restart: false }
  )

// -----------------------------------------------------------------------------
// Tooltip panel
// -----------------------------------------------------------------------------

export interface BubbleOptions {
  /** The anchor in pixels inside a `relative` parent. */
  readonly x: number
  readonly y: number
  /** The parent's width, to flip the panel to the anchor's left near the right edge. */
  readonly within: number
  /** Which side of the anchor the panel prefers. */
  readonly side?: "top" | "right" | "below" | undefined
  readonly width?: number | undefined
  readonly className?: string | undefined
}

/** A floating panel, as the showcase's chart tooltips: a bordered popover card. */
export const Bubble = <M>(h: Html.H<M>, o: BubbleOptions) => {
  const width = o.width ?? 176
  const side = o.side ?? "top"
  const style: Record<string, string> =
    side === "top"
      ? {
          left: `${clamp(o.x - width / 2, 4, Math.max(4, o.within - width - 4))}px`,
          top: `${o.y}px`,
          transform: "translateY(calc(-100% - 10px))"
        }
      : side === "below"
        ? { left: `${clamp(o.x - width / 2, 4, Math.max(4, o.within - width - 4))}px`, top: `${o.y + 12}px` }
        : o.x + width + 20 > o.within
          ? { left: `${Math.max(4, o.x - width - 14)}px`, top: `${o.y}px` }
          : { left: `${o.x + 14}px`, top: `${o.y}px` }
  return h.div
    .attr(
      "class",
      cn(
        "pointer-events-none absolute z-20 rounded-xl border border-border bg-popover text-popover-foreground",
        "shadow-[0_0.25rem_0.375rem_-0.0625rem_oklch(0_0_0/0.4),0_0.5rem_1.5rem_-0.25rem_oklch(0_0_0/0.5)]",
        o.className
      )
    )
    .attr("role", "presentation")
    .style({ width: `${width}px`, ...style })
}

/** A tooltip row: a muted label and a value. */
export const BubbleRow = <M>(h: Html.H<M>, label: string, value: string, swatch?: string) =>
  h.div
    .key(`row-${label}`)
    .attr("class", "flex items-baseline justify-between gap-4 text-sm")
    .children(
      h.span
        .attr("class", "flex items-center gap-2 text-muted-foreground")
        .children(
          swatch === undefined ? "" : h.span.key("swatch").attr("class", "h-0.5 w-2.5 shrink-0 rounded-full").style({ background: swatch }),
          label
        ),
      h.span.attr("class", "font-medium tabular-nums text-popover-foreground").children(value)
    )

/** The arrow with a status for screen readers: `↑ 4%` is "Up 4%". */
export const StatusMark = <M>(h: Html.H<M>, status: Status, className = "size-4") =>
  Icon(h, status === "good" ? CircleCheckIcon : status === "watch" ? TriangleAlertIcon : CircleXIcon, {
    className: cn("shrink-0", className, inkClass[status])
  })

/**
 * Keeps a native input's `value` property on the model's value: the attribute
 * stops steering an input once the user has changed it. Attach it to the
 * `<input>`: `.onMount(SyncValue({ value: "3" }))`.
 */
export const SyncValue = behavior<{ value: typeof Schema.String }>("ChartsKitSyncValue", { value: Schema.String }, ({ node, args }) => {
  if (node instanceof HTMLInputElement && node.value !== args.value) node.value = args.value
})

export interface FloatingTipOptions {
  /** The anchor: a share of the parent's width and a pixel offset from its top. */
  readonly leftPct: number
  readonly top: number | string
  /** Beside the anchor (`right` or `left`, flipping near an edge) or above it. */
  readonly place: "side" | "above"
  readonly width: number
  readonly className?: string | undefined
}

/**
 * A tooltip panel anchored by a percentage of its parent's width, so a chart
 * that scales with CSS needs no measuring. Beside the anchor it flips to the
 * left past the middle; above it, it aligns to an edge near that edge.
 */
export const FloatingTip = <M>(h: Html.H<M>, o: FloatingTipOptions) => {
  const transform =
    o.place === "side"
      ? o.leftPct > 55
        ? "translate(calc(-100% - 14px), -50%)"
        : "translate(14px, -50%)"
      : o.leftPct < 15
        ? "translate(-12px, calc(-100% - 10px))"
        : o.leftPct > 85
          ? "translate(calc(-100% + 12px), calc(-100% - 10px))"
          : "translate(-50%, calc(-100% - 10px))"
  return h.div
    .attr(
      "class",
      cn(
        "pointer-events-none absolute z-20 rounded-xl border border-border bg-popover text-popover-foreground",
        "shadow-[0_0.25rem_0.375rem_-0.0625rem_oklch(0_0_0/0.4),0_0.5rem_1.5rem_-0.25rem_oklch(0_0_0/0.5)]",
        o.className
      )
    )
    .attr("role", "presentation")
    .style({ width: `${o.width}px`, left: `${o.leftPct}%`, top: typeof o.top === "number" ? `${o.top}px` : o.top, transform })
}

/**
 * Focuses its element when it appears or when `seq` changes (a seq of 0 does
 * nothing): `.onMount(FocusOn({ seq: 1 }))`.
 */
export const FocusOn = behavior<{ seq: typeof Schema.Number }>("ChartsKitFocusOn", { seq: Schema.Number }, ({ node, args }) => {
  if (args.seq > 0) node.focus({ preventScroll: true })
})
