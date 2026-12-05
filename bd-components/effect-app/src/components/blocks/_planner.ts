// Shared pieces of the planning blocks (gantt-timeline, smart-scheduler,
// task-breakdown, feedback-board): the people they show, an initials avatar,
// a pill radio group, the icons they need, and three small mounts (a timer,
// a pill-group focus follower and a focus mover).
import { Schema } from "effect"
import type { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { define, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import ChevronDownNode from "lucide/dist/esm/icons/chevron-down.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import CornerDownRightNode from "lucide/dist/esm/icons/corner-down-right.js"
import MessageSquareNode from "lucide/dist/esm/icons/message-square.js"
import PencilNode from "lucide/dist/esm/icons/pencil.js"
import PlusNode from "lucide/dist/esm/icons/plus.js"
import RotateCcwNode from "lucide/dist/esm/icons/rotate-ccw.js"
import SparklesNode from "lucide/dist/esm/icons/sparkles.js"
import SquareNode from "lucide/dist/esm/icons/square.js"
import TriangleAlertNode from "lucide/dist/esm/icons/triangle-alert.js"
import Undo2Node from "lucide/dist/esm/icons/undo-2.js"
import VideoNode from "lucide/dist/esm/icons/video.js"
import ChevronUpNode from "lucide/dist/esm/icons/chevron-up.js"
import CopyNode from "lucide/dist/esm/icons/copy.js"
import GripVerticalNode from "lucide/dist/esm/icons/grip-vertical.js"

export const ChevronDownIcon = define("chevron-down", ChevronDownNode)
export const ChevronUpIcon = define("chevron-up", ChevronUpNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const CopyIcon = define("copy", CopyNode)
export const CornerDownRightIcon = define("corner-down-right", CornerDownRightNode)
export const GripVerticalIcon = define("grip-vertical", GripVerticalNode)
export const MessageSquareIcon = define("message-square", MessageSquareNode)
export const PencilIcon = define("pencil", PencilNode)
export const PlusIcon = define("plus", PlusNode)
export const RotateCcwIcon = define("rotate-ccw", RotateCcwNode)
export const SparklesIcon = define("sparkles", SparklesNode)
export const SquareIcon = define("square", SquareNode)
export const TriangleAlertIcon = define("triangle-alert", TriangleAlertNode)
export const Undo2Icon = define("undo-2", Undo2Node)
export const VideoIcon = define("video", VideoNode)

// -----------------------------------------------------------------------------
// People
// -----------------------------------------------------------------------------

export interface Person {
  readonly id: string
  readonly name: string
  readonly first: string
  readonly initials: string
  /** 1 to 5 (blue, green, orange, violet, pink): the avatar ring and the person's bars. */
  readonly color: 1 | 2 | 3 | 4 | 5
}

export const PEOPLE: Readonly<Record<string, Person>> = {
  ines: { id: "ines", name: "Ines Varga", first: "Ines", initials: "IV", color: 1 },
  tomas: { id: "tomas", name: "Tomas Reyes", first: "Tomas", initials: "TR", color: 2 },
  noor: { id: "noor", name: "Noor Haddad", first: "Noor", initials: "NH", color: 3 },
  kofi: { id: "kofi", name: "Kofi Mensah", first: "Kofi", initials: "KM", color: 4 },
  lena: { id: "lena", name: "Lena Brandt", first: "Lena", initials: "LB", color: 5 },
  arjun: { id: "arjun", name: "Arjun Patel", first: "Arjun", initials: "AP", color: 2 }
}

// Tailwind reads class names as whole strings, so every color is spelled out.
// The showcase colors each person blue, green, orange, violet or pink (the
// theme's `chart-*` tokens are one hue here), so these are palette classes.
export const BORDER = ["border-blue-400/80", "border-blue-400/80", "border-green-400/80", "border-orange-400/80", "border-violet-400/80", "border-pink-400/80"] as const
export const TINT = ["bg-blue-400", "bg-blue-400", "bg-green-400", "bg-orange-400", "bg-violet-400", "bg-pink-400"] as const

/** The round initials avatar: a tinted disc in a ring of the person's chart color. */
export const Chip = <M>(
  h: Html.H<M>,
  person: { readonly name: string; readonly initials: string; readonly color: number },
  className = ""
) =>
  h.span
    .attr("aria-hidden", "true")
    .attr("title", person.name)
    .attr(
      "class",
      cn(
        "relative isolate inline-grid shrink-0 place-items-center overflow-hidden rounded-full border-2 bg-card text-xs font-semibold tracking-tight text-foreground size-7",
        BORDER[person.color],
        className
      )
    )
    .children(h.span.attr("aria-hidden", "true").attr("class", cn("absolute inset-0 -z-10 opacity-25", TINT[person.color])), person.initials)

// -----------------------------------------------------------------------------
// Pill radio group (the rounded segmented switch the showcase uses)
// -----------------------------------------------------------------------------

/**
 * Two jobs for a pill group. It slides the indicator behind the checked pill
 * (the first placement and a resize jump, a change of `value` animates), and
 * it moves focus to the checked pill after a key press changed the selection,
 * so the arrow keys keep working: focus moves only when it is already inside
 * the group on a pill that is no longer the checked one.
 */
const PillGroupMount = behavior("PlannerPillGroup", { value: Schema.String }, ({ node }) => {
  const indicator = node.querySelector<HTMLElement>("[data-pill-indicator]")
  const place = (animate: boolean) => {
    const checked = node.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
    if (indicator === null || checked === null) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    indicator.style.transition = animate && !reduce ? "transform 250ms cubic-bezier(0.23, 1, 0.32, 1), width 250ms cubic-bezier(0.23, 1, 0.32, 1)" : "none"
    indicator.style.width = `${checked.offsetWidth}px`
    indicator.style.transform = `translateX(${checked.offsetLeft}px)`
    indicator.style.opacity = "1"
  }
  const placed = node.dataset.pillPlaced === "1"
  place(placed)
  node.dataset.pillPlaced = "1"
  const observer = new ResizeObserver(() => place(false))
  observer.observe(node)
  const frame = requestAnimationFrame(() => {
    const active = document.activeElement
    if (!(active instanceof HTMLElement) || !node.contains(active) || active.getAttribute("role") !== "radio") return
    if (active.getAttribute("aria-checked") === "true") return
    node.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus()
  })
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
})

export interface PillOption {
  readonly value: string
  /** What the pill shows. */
  readonly children: ReadonlyArray<unknown> | string
}

export interface PillGroupOptions {
  readonly label: string
  readonly value: string
  readonly options: ReadonlyArray<PillOption>
  /** The message for choosing `value`. */
  readonly select: (value: string) => any
  readonly className?: string | undefined
}

export const pillGroup = <M>(h: Html.H<M>, o: PillGroupOptions) => {
  const values = o.options.map((x) => x.value)
  const move = (from: number, to: number) => {
    const next = values[(to + values.length) % values.length]
    return next === undefined || from === to ? undefined : o.select(next)
  }
  return h.div
    .attr("role", "radiogroup")
    .attr("aria-label", o.label)
    .attr("class", cn("relative inline-flex rounded-full bg-muted p-1", o.className))
    .onMount(PillGroupMount({ value: o.value }))
    .children(
      h.span
        .key("pill-indicator")
        .attr("aria-hidden", "true")
        .attr("data-pill-indicator", "")
        .attr("class", "pointer-events-none absolute inset-y-1 left-0 rounded-full bg-background opacity-0 ring-1 ring-border"),
      o.options.map((option, index) => {
        const on = option.value === o.value
        return h.button
          .key(`pill-${option.value}`)
          .attr("type", "button")
          .attr("role", "radio")
          .attr("aria-checked", on ? "true" : "false")
          .attr("tabindex", on ? "0" : "-1")
          .attr(
            "class",
            cn(
              "relative z-10 inline-flex min-h-9 cursor-pointer touch-manipulation items-center rounded-full px-4 text-sm font-medium outline-none transition-colors duration-200",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-muted",
              on ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )
          )
          .on("click", o.select(option.value))
          .on(
            "keydown",
            ({ key }: { readonly key: string }) => {
              if (key === "ArrowRight" || key === "ArrowDown") return move(index, index + 1)
              if (key === "ArrowLeft" || key === "ArrowUp") return move(index, index - 1)
              if (key === "Home") return move(index, 0)
              if (key === "End") return move(index, values.length - 1)
              return undefined
            },
            { preventDefault: true }
          )
          .children(...((typeof option.children === "string" ? [option.children] : option.children) as Array<any>))
      })
    )
}

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

/**
 * A timer that sends `message` every `ms` while `on` is true. The args change
 * when `on` or `ms` does, and the interval restarts then.
 */
export const makeTicker = (name: string, message: unknown) =>
  behavior(name, { on: Schema.Boolean, ms: Schema.Number }, ({ args, send }) => {
    if (!args.on) return undefined
    const id = setInterval(() => send(message as never), args.ms)
    return () => clearInterval(id)
  })

/**
 * Moves focus to the element marked `data-focus="<target>"` inside the node
 * each time `seq` changes (never on the first render).
 */
export const FocusMover = behavior("PlannerFocusMover", { seq: Schema.Number, target: Schema.String }, ({ node, args }) => {
  const seen = Number(node.dataset.focusSeq ?? "0")
  if (args.seq === seen) return undefined
  node.dataset.focusSeq = String(args.seq)
  if (args.target === "") return undefined
  const frame = requestAnimationFrame(() => {
    const items = node.querySelectorAll<HTMLElement>("[data-focus]")
    for (const item of items) {
      if (item.dataset.focus === args.target) {
        item.focus()
        return
      }
    }
  })
  return () => cancelAnimationFrame(frame)
})

export { Icon }
