// Integrations: search the tools a clinic uses, filter them, and connect one
// in place. A connect takes a moment to answer, then the row reads Connected
// and opens its settings.
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Icon, LoaderCircle, Search, X, define } from "@/lib/icons"
import { cn } from "@/lib/utils"
import CircleDotNode from "lucide/dist/esm/icons/circle-dot.js"
import EqualNode from "lucide/dist/esm/icons/equal.js"
import LayoutGridNode from "lucide/dist/esm/icons/layout-grid.js"
import LeafNode from "lucide/dist/esm/icons/leaf.js"
import SparkleNode from "lucide/dist/esm/icons/sparkle.js"
import { CircleCheckIcon } from "./_account"
import { SettingsIcon, StatusPill } from "./_devtools"
import { RollingNumber } from "./_roll"

const CircleDotIcon = define("circle-dot", CircleDotNode)
const EqualIcon = define("equal", EqualNode)
const LayoutGridIcon = define("layout-grid", LayoutGridNode)
const LeafIcon = define("leaf", LeafNode)
const SparkleIcon = define("sparkle", SparkleNode)
const WaveIcon = define("wave", [["path", { d: "M3 12c3-7 6-7 9 0s6 7 9 0" }]])

type Hue = "blue" | "green" | "orange" | "violet" | "pink"

// The showcase's five data hues have no token here, so they are palette classes.
const hues: Record<Hue, { readonly tile: string; readonly glyph: string }> = {
  blue: { tile: "border-blue-400/20 bg-blue-400/10", glyph: "text-blue-400" },
  green: { tile: "border-green-400/20 bg-green-400/10", glyph: "text-green-400" },
  orange: { tile: "border-orange-400/20 bg-orange-400/10", glyph: "text-orange-400" },
  violet: { tile: "border-violet-400/20 bg-violet-400/10", glyph: "text-violet-400" },
  pink: { tile: "border-pink-400/20 bg-pink-400/10", glyph: "text-pink-400" }
}

interface Tool {
  readonly id: string
  readonly name: string
  readonly category: string
  readonly note: string
  readonly hue: Hue
  readonly icon: typeof CircleDotIcon
  /** Drawn as a solid shape, as the showcase does. */
  readonly solid?: boolean
  /** What the one switch in its settings controls. */
  readonly setting: string
}

const TOOLS: ReadonlyArray<Tool> = [
  { id: "tidewell", name: "Tidewell Calendar", category: "Calendars", note: "Two-way sync of each practitioner's bookings and time off.", hue: "blue", icon: CircleDotIcon, setting: "Sync changes both ways" },
  { id: "daybreak", name: "Daybreak", category: "Calendars", note: "Shows open slots on your team's shared planner.", hue: "green", icon: LayoutGridIcon, solid: true, setting: "Show open slots on the planner" },
  { id: "pennycrest", name: "Pennycrest Pay", category: "Payments", note: "Takes deposits when a patient books online.", hue: "orange", icon: EqualIcon, solid: true, setting: "Ask for a deposit on every booking" },
  { id: "tallyhouse", name: "Tallyhouse", category: "Accounts", note: "Sends each paid visit to your books as an invoice.", hue: "violet", icon: LeafIcon, solid: true, setting: "Create an invoice for each paid visit" },
  { id: "chirrup", name: "Chirrup Text", category: "Messages", note: "Sends booking reminders and replies by text.", hue: "pink", icon: WaveIcon, setting: "Send reminders the day before" },
  { id: "postwick", name: "Postwick Mail", category: "Messages", note: "Sends confirmation and follow-up emails from your domain.", hue: "blue", icon: SparkleIcon, solid: true, setting: "Send follow-up emails after a visit" },
  { id: "chartleaf", name: "Chartleaf Records", category: "Records", note: "Opens the patient's notes from a booking.", hue: "green", icon: LeafIcon, solid: true, setting: "Open notes from a booking" },
  { id: "loomline", name: "Loomline Forms", category: "Records", note: "Collects intake forms before the first visit.", hue: "orange", icon: LayoutGridIcon, solid: true, setting: "Send the intake form on booking" },
  { id: "coinrow", name: "Coinrow", category: "Payments", note: "Splits a visit fee between insurer and patient.", hue: "pink", icon: CircleDotIcon, setting: "Split fees automatically" }
]

const CATEGORIES = ["Calendars", "Payments", "Messages", "Records", "Accounts"] as const

const State = Schema.Struct({
  connected: Schema.Boolean,
  pending: Schema.Boolean,
  open: Schema.Boolean,
  setting: Schema.Boolean
})

const Message = UiSchema.TaggedEnum({
  Searched: { value: Schema.String },
  Cleared: {},
  Filtered: { value: Schema.String },
  Connect: { id: Schema.String },
  Connected: { id: Schema.String },
  Configure: { id: Schema.String },
  Switched: { id: Schema.String, on: Schema.Boolean },
  Disconnect: { id: Schema.String }
})

/** The tool answers after a moment. */
const ConnectTool = Command.make("IntegrationsConnect", { args: { id: Schema.String } }, ({ id }) =>
  Effect.sleep(900).pipe(Effect.as(Message.Connected({ id })))
)

const initialState: Record<string, typeof State.Type> = Object.fromEntries(
  TOOLS.map((t) => [
    t.id,
    { connected: t.id === "tidewell" || t.id === "chirrup", pending: false, open: false, setting: true }
  ])
)

export const Integrations = Html.component({
  name: "IntegrationsBlock",
  model: Schema.Struct({
    query: Schema.String,
    filter: Schema.String,
    state: Schema.Record(Schema.String, State),
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ query: "", filter: "all", state: initialState, notice: "" }),
  update: {
    Searched: ($, { value }) => $.evolve({ query: value }),
    Cleared: ($) => $.evolve({ query: "" }),
    Filtered: ($, { value }) => $.evolve({ filter: value }),
    Connect: ($, { id }) => {
      const s = $.model.state[id]
      if (s === undefined || s.connected || s.pending) return $.model
      return $.evolve({ state: { ...$.model.state, [id]: { ...s, pending: true } } }).run(ConnectTool.make({ id }))
    },
    Connected: ($, { id }) => {
      const s = $.model.state[id]
      const tool = TOOLS.find((t) => t.id === id)
      if (s === undefined || tool === undefined || !s.pending) return $.model
      return $.evolve({
        state: { ...$.model.state, [id]: { ...s, pending: false, connected: true } },
        notice: `${tool.name} connected.`
      })
    },
    Configure: ($, { id }) => {
      const s = $.model.state[id]
      return s === undefined ? $.model : $.evolve({ state: { ...$.model.state, [id]: { ...s, open: !s.open } } })
    },
    Switched: ($, { id, on }) => {
      const s = $.model.state[id]
      return s === undefined ? $.model : $.evolve({ state: { ...$.model.state, [id]: { ...s, setting: on } } })
    },
    Disconnect: ($, { id }) => {
      const s = $.model.state[id]
      const tool = TOOLS.find((t) => t.id === id)
      if (s === undefined || tool === undefined) return $.model
      return $.evolve({
        state: { ...$.model.state, [id]: { ...s, connected: false, open: false } },
        notice: `${tool.name} disconnected.`
      })
    }
  },
  view: (h, model) => {
    const q = model.query.trim().toLowerCase()
    const isConnected = (t: Tool) => model.state[t.id]?.connected === true
    const searched = TOOLS.filter((t) => q === "" || `${t.name} ${t.category} ${t.note}`.toLowerCase().includes(q))
    const counts: ReadonlyArray<readonly [string, string, number]> = [
      ["all", "All", searched.length],
      ["connected", "Connected", searched.filter(isConnected).length],
      ...CATEGORIES.map((c) => [c, c, searched.filter((t) => t.category === c).length] as const)
    ]
    const shown = searched.filter((t) => (model.filter === "all" ? true : model.filter === "connected" ? isConnected(t) : t.category === model.filter))

    const filters = h.div
      .attr("role", "radiogroup")
      .attr("aria-label", "Filter tools")
      .attr("class", "flex flex-wrap items-center gap-1")
      .children(
        counts.map(([value, label, count]) =>
          h.label
            .key(`integrations-filter-${value}`)
            .attr(
              "class",
              cn(
                "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-transparent px-3 text-sm font-semibold text-muted-foreground transition-colors",
                "hover:text-foreground has-[:checked]:border-border has-[:checked]:bg-background has-[:checked]:text-foreground",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
              )
            )
            .children(
              h.input
                .attr("type", "radio")
                .attr("name", "integrations-filter")
                .attr("value", value)
                .attr("class", "sr-only")
                .checked(model.filter === value)
                .on("change", () => Message.Filtered({ value })),
              label,
              RollingNumber(h, { key: `integrations-count-${value}`, text: String(count), className: "text-xs font-medium" })
            )
        )
      )

    const row = (t: Tool) => {
      const s = model.state[t.id]!
      const tone = hues[t.hue]
      const panel = `integrations-panel-${t.id}`
      return h.li.key(t.id).attr("class", "px-5 py-3.5").children(
        h.div.attr("class", "flex items-center justify-between gap-4").children(
          h.div.attr("class", "flex min-w-0 items-center gap-3.5").children(
            h.span
              .attr("aria-hidden", "true")
              .attr("class", cn("flex size-10 shrink-0 items-center justify-center rounded-xl border", tone.tile))
              .children(Icon(h, t.icon, { size: 16, className: cn(tone.glyph, t.solid === true && "fill-current") })),
            h.div.attr("class", "flex min-w-0 flex-col").children(
              h.span.attr("class", "flex items-baseline gap-2").children(
                h.span.attr("class", "text-sm font-medium text-foreground").children(t.name),
                h.span.attr("class", "text-xs text-muted-foreground").children(t.category)
              ),
              h.span.attr("class", "text-sm text-muted-foreground").children(t.note)
            )
          ),
          s.connected
            ? h.div.attr("class", "flex shrink-0 items-center gap-2").children(
              StatusPill(h, { tone: "success", className: "h-[1.375rem]" }).children(Icon(h, CircleCheckIcon, { size: 12 }), "Connected"),
              Button(h, { variant: "outline", className: "h-9 gap-2 px-3 font-semibold text-foreground" })
                .attr("aria-label", `Configure ${t.name}, connected`)
                .attr("aria-expanded", s.open ? "true" : "false")
                .attr("aria-controls", panel)
                .on("click", Message.Configure({ id: t.id }))
                .children(Icon(h, SettingsIcon, { size: 14 }), "Configure")
            )
            : Button(h, { className: "h-9 px-4 font-semibold", disabled: s.pending })
              .attr("aria-label", s.pending ? `Connecting ${t.name}` : `Connect ${t.name}`)
              .on("click", Message.Connect({ id: t.id }))
              .children(s.pending ? Icon(h, LoaderCircle, { size: 14, className: "animate-spin" }) : "", s.pending ? "Connecting" : "Connect")
        ),
        s.connected && s.open
          ? h.div.attr("id", panel).attr("class", "mt-3 flex items-center justify-between gap-4 pl-[3.375rem]").children(
            h.label.attr("for", `integrations-setting-${t.id}`).attr("class", "flex cursor-pointer items-center gap-3 text-sm text-foreground").children(
              Switch(h, {
                key: `integrations-setting-${t.id}`,
                id: `integrations-setting-${t.id}`,
                checked: s.setting,
                onCheckedChange: (on) => Message.Switched({ id: t.id, on })
              }),
              t.setting
            ),
            Button(h, { variant: "ghost", className: "font-semibold text-foreground" })
              .attr("aria-label", `Disconnect ${t.name}`)
              .on("click", Message.Disconnect({ id: t.id }))
              .children("Disconnect")
          )
          : ""
      )
    }

    const search = h.div.attr("class", "relative w-[14.5rem] shrink-0").children(
      Icon(h, Search, { size: 14, className: "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" }),
      Input(h, { className: "h-10 border-transparent bg-background pl-9 pr-9 text-base" })
        .attr("type", "text")
        .attr("aria-label", "Search tools")
        .attr("placeholder", "Search tools")
        .attr("autocomplete", "off")
        .value(model.query)
        .on("input", ({ value }: { readonly value: string }) => Message.Searched({ value }))
        .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" && model.query !== "" ? Message.Cleared() : undefined)),
      model.query === ""
        ? ""
        : h.button
          .attr("type", "button")
          .attr("aria-label", "Clear search")
          .attr("class", "absolute right-2 top-1/2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
          .on("click", Message.Cleared())
          .children(Icon(h, X, { size: 14 }))
    )

    return Card(h, { className: "w-full overflow-hidden rounded-2xl" }).attr("aria-label", "Integrations").children(
      h.div.attr("class", "flex flex-col gap-4 px-5 pb-4 pt-5").children(
        h.div.attr("class", "flex items-start justify-between gap-6").children(
          h.div.children(
            h.h2.attr("class", "text-base font-semibold text-foreground").children("Integrations"),
            h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children("Connect the tools your clinics already use. Bookings flow to them on their own.")
          ),
          search
        ),
        filters
      ),
      shown.length === 0
        ? h.p.attr("class", "border-t border-border px-5 py-16 text-center text-sm text-muted-foreground").children(
          q !== "" ? `No tool here matches “${model.query.trim()}”.` : "No tool is in this group yet."
        )
        : h.ul.attr("aria-label", "Tools").attr("class", "border-t border-border py-2").children(shown.map(row)),
      h.p.attr("role", "status").attr("class", "sr-only").children(model.notice)
    )
  }
})
