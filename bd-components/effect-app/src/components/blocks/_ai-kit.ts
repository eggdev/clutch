// Shared by the AI blocks: a token stream that runs on an Effect fiber, the
// sparkle mark, a blinking caret, citation chips and a few icons.
//
// There is no model behind any block. A response is canned sample text, and
// it reaches the screen the way a real one would: as a Stream of token
// counts, spaced by a Schedule, run by a mount. Stopping a response does not
// flip a flag the stream polls; the mount switches to a stream that does
// nothing, and Effect interrupts the fiber that was spacing the tokens.
import { Schedule, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { Html } from "effect/ui/html"
import ArrowUpNode from "lucide/dist/esm/icons/arrow-up.js"
import ArrowUpRightNode from "lucide/dist/esm/icons/arrow-up-right.js"
import CalendarNode from "lucide/dist/esm/icons/calendar.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import ClockNode from "lucide/dist/esm/icons/clock.js"
import InfoNode from "lucide/dist/esm/icons/info.js"
import PauseNode from "lucide/dist/esm/icons/pause.js"
import PlayNode from "lucide/dist/esm/icons/play.js"
import PlugNode from "lucide/dist/esm/icons/plug.js"
import Redo2Node from "lucide/dist/esm/icons/redo-2.js"
import RotateCcwNode from "lucide/dist/esm/icons/rotate-ccw.js"
import RotateCwNode from "lucide/dist/esm/icons/rotate-cw.js"
import Share2Node from "lucide/dist/esm/icons/share-2.js"
import ShieldCheckNode from "lucide/dist/esm/icons/shield-check.js"
import SparklesNode from "lucide/dist/esm/icons/sparkles.js"
import Undo2Node from "lucide/dist/esm/icons/undo-2.js"
import UsersRoundNode from "lucide/dist/esm/icons/users-round.js"

import { define, Icon } from "@/lib/icons"
import { reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

export { Icon }

export const ArrowUpIcon = define("arrow-up", ArrowUpNode)
export const ArrowUpRightIcon = define("arrow-up-right", ArrowUpRightNode)
export const CalendarIcon = define("calendar", CalendarNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const ClockIcon = define("clock", ClockNode)
export const InfoIcon = define("info", InfoNode)
export const PauseIcon = define("pause", PauseNode)
export const PlayIcon = define("play", PlayNode)
export const PlugIcon = define("plug", PlugNode)
export const Redo2Icon = define("redo-2", Redo2Node)
export const RotateCcwIcon = define("rotate-ccw", RotateCcwNode)
export const RotateCwIcon = define("rotate-cw", RotateCwNode)
export const Share2Icon = define("share-2", Share2Node)
export const ShieldCheckIcon = define("shield-check", ShieldCheckNode)
export const SparklesIcon = define("sparkles", SparklesNode)
export const Undo2Icon = define("undo-2", Undo2Node)
export const UsersRoundIcon = define("users-round", UsersRoundNode)

// ----- The token stream ----------------------------------------------------------

/** A response split into tokens: each word with the space after it. */
export const tokenize = (text: string): ReadonlyArray<string> => text.match(/\S+\s*/g) ?? []

/** The first `count` tokens, joined. */
export const revealed = (tokens: ReadonlyArray<string>, count: number): string => tokens.slice(0, Math.max(0, count)).join("")

/**
 * What a streaming mount is told: `run` names one response (a new run starts
 * over), `on` is whether it is still coming, `total` how many ticks it has,
 * and `ms` the average gap between two ticks.
 */
export interface StreamArgs {
  readonly run: number
  readonly on: boolean
  readonly total: number
  readonly ms: number
}

/**
 * The ticks of one response: 1, 2 ... total, each spaced by a jittered
 * Schedule so the words arrive unevenly, the way tokens do. Under reduced
 * motion the whole response arrives in one tick.
 */
export const tickStream = (args: StreamArgs): Stream.Stream<number> =>
  !args.on || args.total <= 0
    ? Stream.empty
    : reducedMotion() || args.ms <= 0
    ? Stream.make(args.total)
    : Stream.range(1, args.total).pipe(Stream.schedule(Schedule.jittered(Schedule.spaced(args.ms))))

/**
 * A mount that sends `tick(n)` as the stream reaches tick `n`. The mount reads
 * its args as they change: a new `run` interrupts the stream and starts
 * another, and `on: false` (Stop, Escape, a finished response) switches to an
 * empty stream. `Stream.switchMap` interrupts the inner stream, which is the
 * fiber that was waiting out the schedule.
 */
export const makeStreamer = (name: string, tick: (n: number) => unknown) =>
  Mount.makeStream(
    name,
    {
      args: {
        run: Schema.Number,
        on: Schema.Boolean,
        total: Schema.Number,
        ms: Schema.Number
      }
    } as any,
    ((_node: unknown, _args: StreamArgs, changes: Stream.Stream<StreamArgs>) =>
      changes.pipe(Stream.switchMap((args) => tickStream(args).pipe(Stream.map(tick))))) as any
  ) as (args: StreamArgs) => any

/** `Escape` while a response streams: the block's own keydown handler calls this. */
export const isEscape = (key: string) => key === "Escape"

// ----- Small pieces ----------------------------------------------------------------

/** The sparkle that marks anything the assistant wrote. */
export const SparkleMark = <M>(h: Html.H<M>, className = "size-4") =>
  Icon(h, SparklesIcon, { className: cn("shrink-0 text-primary", className) })

/** The blinking bar after streamed text. Hidden from assistive technology. */
export const Caret = <M>(h: Html.H<M>) =>
  h.span
    .key("caret")
    .attr("aria-hidden", "true")
    .attr("class", "ml-0.5 inline-block h-[1.05em] w-px translate-y-[0.2em] animate-pulse bg-primary")

/** A stop glyph: the small solid square on Stop buttons. */
export const StopGlyph = <M>(h: Html.H<M>, className = "size-2.5") =>
  h.span.attr("aria-hidden", "true").attr("class", cn("inline-block rounded-[2px] bg-current", className))

/** A pulsing dot that says something is running. */
export const PulseDot = <M>(h: Html.H<M>, className = "bg-primary") =>
  h.span.attr("aria-hidden", "true").attr("class", cn("inline-block size-2 shrink-0 rounded-full", className))

/** Tints for sources, one per citation number: data colors with no token. */
export const SOURCE_TINTS = [
  "bg-blue-500/20 text-blue-300",
  "bg-sky-500/20 text-sky-300",
  "bg-violet-500/20 text-violet-300",
  "bg-amber-500/20 text-amber-300",
  "bg-emerald-500/20 text-emerald-300",
  "bg-pink-500/20 text-pink-300"
] as const

/** The numbered square of a source, tinted by its number. */
export const SourceTile = <M>(h: Html.H<M>, n: number, className = "") =>
  h.span
    .attr("aria-hidden", "true")
    .attr(
      "class",
      cn(
        "inline-flex size-6 shrink-0 select-none items-center justify-center rounded-md text-xs font-semibold tabular-nums",
        SOURCE_TINTS[(n - 1) % SOURCE_TINTS.length],
        className
      )
    )
    .children(String(n))

/** The status line of a response: "m:ss". */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Small seeded generator: the same seed gives the same scores. */
export const seeded = (seed: number) => {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
