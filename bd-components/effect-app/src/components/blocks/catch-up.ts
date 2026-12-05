// Catch up digest: pick a range, let the assistant read the connected tools,
// and work through the ranked updates it streams in. The updates are canned
// sample text, written word by word from an Effect Stream (see _ai-kit); Stop
// or Escape interrupts the stream and keeps what has arrived.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Check } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { ArrowUpRightIcon as ArrowUpRight, Caret, Icon, makeStreamer, plural, RotateCcwIcon, SparklesIcon, StopGlyph, tokenize } from "./_ai-kit"
import { Avatar, type Hue } from "./_support"

// ----- Sample data ---------------------------------------------------------------

type Rank = "needs" | "decided" | "done" | "info"

const RANKS: ReadonlyArray<{ readonly id: Rank; readonly label: string; readonly dot: string }> = [
  { id: "needs", label: "Needs you", dot: "bg-orange-400" },
  { id: "decided", label: "Decided", dot: "bg-violet-400" },
  { id: "done", label: "Done", dot: "bg-green-400" },
  { id: "info", label: "For your information", dot: "bg-blue-400" }
]

const TOOLS = [
  { id: "Calendar", letter: "C", tint: "bg-blue-500/20 text-blue-300" },
  { id: "Inbox", letter: "I", tint: "bg-orange-500/20 text-orange-300" },
  { id: "Ledger", letter: "L", tint: "bg-emerald-500/20 text-emerald-300" },
  { id: "Huddle", letter: "H", tint: "bg-violet-500/20 text-violet-300" }
] as const
type ToolId = (typeof TOOLS)[number]["id"]

interface Person {
  readonly name: string
  readonly hue: Hue
}
const LENA: Person = { name: "Lena Brooks", hue: "emerald" }
const SAM: Person = { name: "Sam Ibarra", hue: "violet" }
const AYO: Person = { name: "Ayo Okafor", hue: "sky" }
const MAYA: Person = { name: "Maya Hart", hue: "pink" }
const TOM: Person = { name: "Tom Reyes", hue: "orange" }
const SARA: Person = { name: "Sara Lindqvist", hue: "amber" }

interface Update {
  readonly id: string
  readonly rank: Rank
  readonly tool: ToolId
  readonly text: string
  readonly people: ReadonlyArray<Person>
  readonly meta: string
  /** How many days ago it happened; a range keeps what is this recent. */
  readonly age: number
}

/** Highest priority first within a rank. */
const UPDATES: ReadonlyArray<Update> = [
  { id: "rota", rank: "needs", tool: "Huddle", text: "Dr Okafor asked you to approve two extra Saturday sessions at Mill Lane.", people: [AYO], meta: "Rota request", age: 5 },
  { id: "ticket", rank: "needs", tool: "Inbox", text: "A patient disputed a $40 late cancellation fee and wants a reply by Friday.", people: [LENA], meta: "Ticket 3318", age: 1 },
  { id: "lease", rank: "needs", tool: "Ledger", text: "The Northgate lease renewal needs your signature before the 14th.", people: [TOM], meta: "Lease NG-2", age: 6 },
  { id: "reminders", rank: "decided", tool: "Huddle", text: "The team chose to send reminder texts 48 hours ahead instead of 24.", people: [SAM, AYO], meta: "Thread 912", age: 1 },
  { id: "hours", rank: "decided", tool: "Calendar", text: "Harbour Street will close at 6 pm on Fridays from December.", people: [MAYA], meta: "Hours change", age: 2 },
  { id: "forms", rank: "decided", tool: "Huddle", text: "New patients will fill in their forms online before the first visit.", people: [SARA], meta: "Thread 874", age: 4 },
  { id: "room3", rank: "done", tool: "Calendar", text: "Room 3 at The Quay is back in the booking calendar after repairs.", people: [TOM], meta: "Room 3", age: 3 },
  { id: "waitlist", rank: "done", tool: "Calendar", text: "The October waitlist report was filed and sent to each clinic lead.", people: [MAYA], meta: "Waitlist report", age: 5 },
  { id: "noshows", rank: "info", tool: "Calendar", text: "No-shows fell to 4.1% this week, the lowest since March.", people: [LENA], meta: "Weekly report", age: 1 },
  { id: "staff", rank: "info", tool: "Huddle", text: "Two new reception staff start on Monday and shadow Harbour Street.", people: [SARA], meta: "Welcome thread", age: 2 },
  { id: "evenings", rank: "info", tool: "Calendar", text: "Evening slots at Mill Lane filled 14 of 15 places in the first week.", people: [AYO], meta: "Mill Lane", age: 6 }
]

const RANGES = [
  { label: "1 day", phrase: "1 day", days: 1 },
  { label: "3 days", phrase: "3 days", days: 3 },
  { label: "1 week", phrase: "7 days", days: 7 }
] as const

/** The updates a range keeps, ranked: by rank, then by the order above. */
const forRange = (range: number): ReadonlyArray<Update> =>
  RANKS.flatMap((r) => UPDATES.filter((u) => u.rank === r.id && u.age <= RANGES[range]!.days))

const TICK_MS = 34
/** Ticks the assistant spends reading each tool before the list starts. */
const READ_TICKS = 5
const LEAD = TOOLS.length * READ_TICKS
const tokensOf = (u: Update) => tokenize(u.text)
const totalFor = (range: number) => LEAD + forRange(range).reduce((n, u) => n + tokensOf(u).length, 0)

/** How many words of each update are showing after `tick` ticks. */
const wordsShown = (range: number, tick: number): ReadonlyArray<number> => {
  let left = Math.max(0, tick - LEAD)
  return forRange(range).map((u) => {
    const n = Math.min(left, tokensOf(u).length)
    left -= n
    return n
  })
}

// ----- Component -------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Range: { index: Schema.Number },
  Started: {},
  Stopped: {},
  Tick: { n: Schema.Number },
  Read: { id: Schema.String },
  Opened: { id: Schema.String },
  AllRead: {}
})

const Streamer = makeStreamer("CatchUpStreamer", (n) => Message.Tick({ n }))

export const CatchUp = Html.component({
  name: "CatchUpBlock",
  model: Schema.Struct({
    phase: Schema.Literals(["idle", "running", "done", "stopped"]),
    run: Schema.Number,
    tick: Schema.Number,
    range: Schema.Number,
    read: Schema.Array(Schema.String),
    /** The last update opened, for the line in the footer. */
    opened: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ phase: "idle" as const, run: 0, tick: 0, range: 1, read: [] as ReadonlyArray<string>, opened: "" }),
  update: {
    Range: ($, { index }) =>
      $.model.phase === "idle"
        ? $.evolve({ range: index })
        : $.evolve({ range: index, phase: "running", run: $.model.run + 1, tick: 0, read: [], opened: "" }),
    Started: ($) =>
      $.model.phase === "running"
        ? $.model
        : $.evolve({ phase: "running", run: $.model.run + 1, tick: 0, read: [], opened: "" }),
    Stopped: ($) => ($.model.phase === "running" ? $.evolve({ phase: "stopped" }) : $.model),
    Tick: ($, { n }) => {
      const m = $.model
      if (m.phase !== "running") return m
      const total = totalFor(m.range)
      return $.evolve(n >= total ? { tick: total, phase: "done" } : { tick: n })
    },
    Read: ($, { id }) =>
      $.evolve({ read: $.model.read.includes(id) ? $.model.read.filter((x) => x !== id) : [...$.model.read, id], opened: "" }),
    Opened: ($, { id }) =>
      $.evolve({
        read: $.model.read.includes(id) ? $.model.read : [...$.model.read, id],
        opened: UPDATES.find((u) => u.id === id)?.meta ?? ""
      }),
    AllRead: ($) => $.evolve({ read: forRange($.model.range).map((u) => u.id), opened: "" })
  },
  view: (h, model) => {
    const running = model.phase === "running"
    const idle = model.phase === "idle"
    const items = forRange(model.range)
    const shown = wordsShown(model.range, model.tick)
    const listed = !idle && model.tick > LEAD
    const range = RANGES[model.range]!
    const unread = (u: Update) => !model.read.includes(u.id)
    const readCount = items.filter((u) => model.read.includes(u.id)).length
    const toolsRead = Math.min(TOOLS.length, Math.floor(model.tick / READ_TICKS))

    // ----- Header -----
    const title = idle
      ? "Welcome back, Priya"
      : running && !listed
      ? "Reading your tools"
      : running
      ? `${plural(shown.filter((n, i) => n === tokensOf(items[i]!).length).length, "update")} so far`
      : `${plural(items.length, "update")} while you were away`

    const rangeTabs = h.div
      .attr("role", "group")
      .attr("aria-label", "Range")
      .attr("class", "flex items-center gap-1")
      .children(
        ...RANGES.map((r, i) =>
          h.button
            .key(`range-${i}`)
            .attr("type", "button")
            .attr("aria-pressed", model.range === i ? "true" : "false")
            .attr(
              "class",
              cn(
                "h-9 rounded-full px-4 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                model.range === i ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
              )
            )
            .on("click", Message.Range({ index: i }))
            .children(r.label)
        )
      )

    // ----- Body -----
    const toolCard = (t: (typeof TOOLS)[number], i: number) => {
      const count = items.length === 0 ? 0 : UPDATES.filter((u) => u.tool === t.id && u.age <= range.days).length
      const reading = running && i === toolsRead && !listed
      const waiting = running && i > toolsRead && !listed
      return h.li
        .key(`tool-${t.id}`)
        .attr("class", "flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5")
        .children(
          h.span
            .attr("aria-hidden", "true")
            .attr("class", cn("inline-flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-medium", t.tint))
            .children(t.letter),
          h.span
            .attr("class", "min-w-0")
            .children(
              h.span.attr("class", "block text-sm leading-5 text-foreground").children(t.id),
              h.span
                .attr("class", "block text-xs leading-4 text-muted-foreground")
                .children(reading ? "Reading..." : waiting ? "Waiting" : `${count} updates`)
            )
        )
    }

    const intro = h.div
      .key("intro")
      .attr("class", "flex h-full flex-col justify-center px-5")
      .children(
        h.p
          .attr("class", "max-w-[26rem] text-sm leading-5 text-muted-foreground")
          .children(
            idle
              ? `The assistant reads your connected tools for the last ${range.phrase} and ranks what needs you first.`
              : `Reading your connected tools for the last ${range.phrase}.`
          ),
        h.ul.attr("aria-label", "Connected tools").attr("class", "mt-5 grid grid-cols-4 gap-3").children(...TOOLS.map(toolCard)),
        h.div
          .attr("class", "mt-5")
          .children(
            idle
              ? Button(h, { variant: "default", className: "h-9 gap-2 px-3 text-sm font-semibold" })
                  .key("go")
                  .attr("type", "button")
                  .on("click", Message.Started())
                  .children(Icon(h, SparklesIcon, { className: "size-4" }), "Catch me up")
              : ""
          )
      )

    const row = (u: Update, i: number) => {
      const words = shown[i]!
      const total = tokensOf(u).length
      const finished = words === total
      const tool = TOOLS.find((t) => t.id === u.tool)!
      const isRead = !unread(u)
      return h.li
        .key(`update-${u.id}`)
        .attr("class", "flex items-start gap-3 py-2")
        .children(
          h.span
            .attr("aria-hidden", "true")
            .attr("class", cn("mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-medium", tool.tint))
            .children(tool.letter),
          h.div
            .attr("class", "min-w-0 flex-1")
            .children(
              h.p
                .attr("class", cn("min-h-5 text-[15px] leading-5 transition-colors duration-200", isRead ? "text-muted-foreground" : "text-foreground"))
                .children(
                  tokensOf(u).slice(0, words).join(""),
                  running && !finished ? Caret(h) : ""
                ),
              h.div
                .attr("class", cn("mt-1.5 flex items-center gap-2 transition-opacity duration-300", finished ? "opacity-100" : "opacity-0"))
                .children(
                  h.span
                    .attr("class", "flex items-center")
                    .children(
                      ...u.people.map((p, j) =>
                        Avatar(h, { name: p.name, hue: p.hue, className: cn("size-6 text-[10px] ring-2 ring-card", j > 0 && "-ml-1.5") })
                      )
                    ),
                  h.span.attr("class", "text-xs leading-4 text-muted-foreground").children(u.meta)
                )
            ),
          h.div
            .attr("class", cn("flex shrink-0 items-center gap-1 transition-opacity duration-300", finished ? "opacity-100" : "pointer-events-none opacity-0"))
            .children(
              Button(h, { variant: "ghost", size: "icon-sm" })
                .attr("type", "button")
                .attr("aria-label", `Open ${u.meta}`)
                .attr("tabindex", finished ? undefined : "-1")
                .on("click", Message.Opened({ id: u.id }))
                .children(Icon(h, ArrowUpRight, { className: "size-3.5 text-foreground" })),
              Button(h, { variant: "ghost", size: "icon-sm" })
                .attr("type", "button")
                .attr("aria-label", isRead ? `Mark ${u.meta} unread` : `Mark ${u.meta} read`)
                .attr("aria-pressed", isRead ? "true" : "false")
                .attr("tabindex", finished ? undefined : "-1")
                .on("click", Message.Read({ id: u.id }))
                .children(Icon(h, Check, { className: cn("size-3.5", isRead ? "text-success" : "text-muted-foreground") }))
            )
        )
    }

    const sections = RANKS.map((r) => ({
      r,
      rows: items.map((u, i) => ({ u, i })).filter(({ u }) => u.rank === r.id)
    })).filter((s) => s.rows.length > 0 && s.rows.some(({ i }) => shown[i]! > 0))

    const list = h.div
      .key("list")
      .attr("class", "h-full overflow-y-auto px-5 pb-2 pt-3")
      .attr("tabindex", "0")
      .attr("aria-label", "Updates")
      .children(
        ...sections.map(({ r, rows }) =>
          h.section
            .key(`rank-${r.id}`)
            .attr("class", "pb-3")
            .attr("aria-label", r.label)
            .children(
              h.h3
                .attr("class", "flex items-center gap-2 py-2 text-xs font-medium text-muted-foreground")
                .children(
                  h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", r.dot)),
                  r.label,
                  h.span.attr("class", "font-normal text-muted-foreground/80").children(String(rows.filter(({ i }) => shown[i]! > 0).length))
                ),
              h.ul.children(...rows.filter(({ i }) => shown[i]! > 0).map(({ u, i }) => row(u, i)))
            )
        )
      )

    // ----- Footer -----
    const footerText = idle
      ? `${plural(TOOLS.length, "tool")} connected`
      : running
      ? "Reading your tools"
      : model.opened !== ""
      ? `Opened ${model.opened}`
      : model.phase === "stopped"
      ? `Stopped, ${readCount} of ${items.length} read`
      : `${readCount} of ${items.length} read`

    const footerActions = idle
      ? ""
      : running
      ? Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold" })
          .key("stop")
          .attr("type", "button")
          .attr("aria-label", "Stop reading")
          .on("click", Message.Stopped())
          .children(StopGlyph(h), "Stop")
      : h.div
          .key("after")
          .attr("class", "flex items-center gap-2")
          .children(
            Button(h, { variant: "ghost", className: "h-8 gap-2 px-3 text-sm font-semibold" })
              .attr("type", "button")
              .on("click", Message.Started())
              .children(Icon(h, RotateCcwIcon, { className: "size-3.5" }), "Read again"),
            Button(h, { variant: "outline", className: "h-8 px-3 text-sm font-semibold" })
              .attr("type", "button")
              .attr("aria-disabled", readCount === items.length ? "true" : undefined)
              .on("click", Message.AllRead())
              .children("Mark all as read")
          )

    return h.section
      .attr("class", "flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .attr("aria-label", "Catch up digest")
      .onMount(Streamer({ run: model.run, on: running, total: totalFor(model.range), ms: TICK_MS }))
      .on(
        "keydown",
        ({ key }: { readonly key: string }) => (key === "Escape" && running ? Message.Stopped() : undefined),
        { preventDefault: false }
      )
      .children(
        h.div
          .attr("class", "flex items-center justify-between gap-4 border-b border-border px-5 py-4")
          .children(
            h.div.children(
              h.h2.attr("class", "text-[15px] font-semibold leading-5 text-foreground").children(title),
              h.p.attr("class", "mt-0.5 text-sm leading-5 text-muted-foreground").children("Fernhill, Harbour Street clinic")
            ),
            rangeTabs
          ),
        h.div.attr("class", "h-[28rem]").children(listed ? list : intro),
        h.div
          .attr("class", "flex min-h-[3.25rem] items-center justify-between gap-4 border-t border-border px-5 py-2")
          .children(
            h.p.attr("role", "status").attr("class", "text-sm text-muted-foreground").children(footerText),
            footerActions
          )
      )
  }
})
