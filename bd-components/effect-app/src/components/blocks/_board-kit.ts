// Shared by the scheduling and board blocks (availability-picker, project-board,
// week-calendar, kanban-board): the person / label colors, an initials avatar,
// a pill switch, and the few lucide icons those blocks draw.
import type { Html } from "effect/ui/html"

import { ToggleGroup } from "@/components/ui/toggle-group"
import { define } from "@/lib/icons"
import ArrowLeftNode from "lucide/dist/esm/icons/arrow-left.js"
import ArrowRightNode from "lucide/dist/esm/icons/arrow-right.js"
import CalendarNode from "lucide/dist/esm/icons/calendar.js"
import ChevronLeftNode from "lucide/dist/esm/icons/chevron-left.js"
import ChevronRightNode from "lucide/dist/esm/icons/chevron-right.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import ClockNode from "lucide/dist/esm/icons/clock.js"
import GlobeNode from "lucide/dist/esm/icons/globe.js"
import ListTreeNode from "lucide/dist/esm/icons/list-tree.js"
import MessageSquareNode from "lucide/dist/esm/icons/message-square.js"
import PlusNode from "lucide/dist/esm/icons/plus.js"
import { cn } from "@/lib/utils"

export const ArrowLeftIcon = define("arrow-left", ArrowLeftNode)
export const ArrowRightIcon = define("arrow-right", ArrowRightNode)
export const CalendarIcon = define("calendar", CalendarNode)
export const ChevronLeftIcon = define("chevron-left", ChevronLeftNode)
export const ChevronRightIcon = define("chevron-right", ChevronRightNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const ClockIcon = define("clock", ClockNode)
export const GlobeIcon = define("globe", GlobeNode)
export const ListTreeIcon = define("list-tree", ListTreeNode)
export const MessageSquareIcon = define("message-square", MessageSquareNode)
export const PlusIcon = define("plus", PlusNode)

/**
 * Data colors. The theme's `chart-*` tokens are one hue here, so people, labels
 * and calendars take Tailwind palette colors instead (full class names, so the
 * compiler sees them).
 */
export type Tone = "blue" | "green" | "orange" | "violet" | "pink"

export const TONE: Record<
  Tone,
  { readonly border: string; readonly bg: string; readonly dot: string; readonly bar: string; readonly ring: string }
> = {
  blue: { border: "border-blue-400", bg: "bg-blue-400", dot: "bg-blue-400", bar: "bg-blue-400", ring: "outline-blue-400" },
  green: { border: "border-green-400", bg: "bg-green-400", dot: "bg-green-400", bar: "bg-green-400", ring: "outline-green-400" },
  orange: { border: "border-orange-400", bg: "bg-orange-400", dot: "bg-orange-400", bar: "bg-orange-400", ring: "outline-orange-400" },
  violet: { border: "border-violet-400", bg: "bg-violet-400", dot: "bg-violet-400", bar: "bg-violet-400", ring: "outline-violet-400" },
  pink: { border: "border-pink-400", bg: "bg-pink-400", dot: "bg-pink-400", bar: "bg-pink-400", ring: "outline-pink-400" }
}

export interface Person {
  readonly id: string
  readonly name: string
  readonly initials: string
  readonly tone: Tone
}

/** An initials avatar: a tinted disc with a colored ring. Plain markup, so a drag overlay can copy it. */
export const Initials = <M>(
  h: Html.H<M>,
  person: Pick<Person, "name" | "initials" | "tone">,
  options: { readonly className?: string; readonly label?: boolean } = {}
) => {
  const tone = TONE[person.tone]
  const el = h.span
    .attr(
      "class",
      cn(
        "relative isolate inline-grid size-7 shrink-0 place-items-center overflow-hidden rounded-full border-2 bg-card text-xs font-semibold tracking-tight text-foreground",
        tone.border,
        options.className
      )
    )
    .attr("title", person.name)
  const labelled = options.label === false
    ? el.attr("aria-hidden", "true")
    : el.attr("role", "img").attr("aria-label", person.name)
  return labelled.children(
    h.span.attr("aria-hidden", "true").attr("class", cn("absolute inset-0 -z-10 opacity-25", tone.bg)),
    person.initials
  )
}

/** A row of overlapping initials avatars, with an optional "+n". */
export const AvatarRow = <M>(
  h: Html.H<M>,
  people: ReadonlyArray<Person>,
  options: { readonly size: string; readonly more?: number; readonly label: string }
) =>
  h.span
    .attr("role", "img")
    .attr("aria-label", options.label)
    .attr("class", "flex items-center -space-x-1.5")
    .children(
      people.map((person) =>
        Initials(h, person, { className: cn(options.size, "ring-2 ring-card"), label: false }).key(`row-${person.id}`)
      ),
      options.more !== undefined && options.more > 0
        ? h.span
          .key("row-more")
          .attr("aria-hidden", "true")
          .attr(
            "class",
            cn(
              "inline-grid shrink-0 place-items-center rounded-full border-2 border-border bg-card text-xs font-medium tracking-tight text-muted-foreground ring-2 ring-card",
              options.size
            )
          )
          .children(`+${options.more}`)
        : ""
    )

/** A rounded pill switch over a few options (a radiogroup with a sliding thumb). */
export const PillSwitch = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly label: string
    readonly value: string
    readonly options: ReadonlyArray<{ readonly value: string; readonly label: string }>
    readonly onChange: (value: string) => M
    readonly className?: string
  }
) =>
  ToggleGroup(h, {
    key: options.key,
    type: "single",
    value: options.value,
    onValueChange: (next) => (next === "" || Array.isArray(next) ? undefined : options.onChange(next)),
    className: cn("rounded-full border-0 bg-muted [&_button>div]:rounded-full", options.className),
    attrs: { "aria-label": options.label },
    view: (g) =>
      g.root().children(
        options.options.map((o) =>
          g.item(o.value, { className: "min-h-9 rounded-full px-4 py-2 text-sm" }).children(o.label)
        )
      )
  })
