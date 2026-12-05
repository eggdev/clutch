// Booking journey as a flow diagram: three channels feed the booking page and
// people drop out at each step from picking a time to attending. Hover or
// focus a channel to trace its people through every step, a step to light the
// flows around it, or a flow to read its numbers. The listbox under the
// diagram makes every channel and step reachable by keyboard: arrow keys move,
// Enter keeps a trace and Escape clears it.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { fmt, hue, ink, MINUS, Panel, PanelHeader, pointerTrack } from "./_charts-kit"
import { RangePicker } from "./_metrics"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Data: 8,000 people over 30 days, by channel and step
// -----------------------------------------------------------------------------

type ChannelId = "search" | "ads" | "referral"
const channelIds: ReadonlyArray<ChannelId> = ["search", "ads", "referral"]

interface Channel {
  readonly id: ChannelId
  readonly name: string
  /** People still in the journey at each of the five steps. */
  readonly steps: readonly [number, number, number, number, number]
  readonly node: string
  readonly text: string
}

const channels: Record<ChannelId, Channel> = {
  search: { id: "search", name: "Search", steps: [4200, 2800, 2200, 1900, 1722], node: "oklch(0.66 0.19 245)", text: "oklch(0.8 0.1 245)" },
  ads: { id: "ads", name: "Ads", steps: [2600, 1356, 960, 800, 624], node: "oklch(0.56 0.2 285)", text: "oklch(0.78 0.12 290)" },
  referral: { id: "referral", name: "Referral", steps: [1200, 920, 806, 798, 684], node: "oklch(0.67 0.22 350)", text: "oklch(0.8 0.13 350)" }
}

const stepNames = ["Visited", "Picked a time", "Gave details", "Confirmed", "Attended"] as const
const dropNames = ["No time picked", "No details", "Not confirmed", "Did not attend"] as const
/** Where each step's drop-off is said to happen, for the caption. */
const dropPlaces = ["picking a time", "the details form", "confirming", "attending"] as const
const stepIds = ["visited", "picked", "details", "confirmed", "attended"] as const
const dropIds = ["nopick", "nodetails", "noconfirm", "noattend"] as const
const stepVerbs = ["visited", "picked a time", "gave details", "confirmed", "attended"] as const

const totals = [0, 1, 2, 3, 4].map((k) => channelIds.reduce((a, c) => a + channels[c].steps[k]!, 0)) as [number, number, number, number, number]
const STEP_GREEN = "oklch(0.74 0.2 152)"
const STEP_TEXT = "oklch(0.84 0.14 150)"
const DROP_ORANGE = hue.orange
const DROP_TEXT = ink.risk

const percent = (n: number, of: number) => ((n / of) * 100).toFixed(1)
const dropPercent = (kept: number, of: number) => (100 - Number(percent(kept, of))).toFixed(1)

// -----------------------------------------------------------------------------
// Geometry, in a 100 by 100 space that stretches to the diagram's box
// -----------------------------------------------------------------------------

const SCALE = 0.00775
const NODE_W = 2.4
const COLUMN = 19.52
const colX = (k: number) => COLUMN * (k + 1)
const stepTop = (k: number) => 19 - 4.75 * k
const GAP = 12

interface Node {
  /** The id the pointer and keyboard use: `c:search`, `n:picked`. */
  readonly hit: string
  readonly x: number
  readonly top: number
  readonly height: number
}

const sourceTop = (() => {
  const tops: Record<string, number> = {}
  let y = 19
  for (const c of channelIds) {
    tops[c] = y
    y += channels[c].steps[0] * SCALE + 5
  }
  return tops
})()

const sourceNodes = channelIds.map((c): Node => ({ hit: `c:${c}`, x: 0, top: sourceTop[c]!, height: channels[c].steps[0] * SCALE }))
const stepNodes = stepIds.map((id, k): Node => ({ hit: `n:${id}`, x: colX(k), top: stepTop(k), height: totals[k]! * SCALE }))
const dropNodes = dropIds.map(
  (id, k): Node => ({ hit: `n:${id}`, x: colX(k + 1), top: stepTop(k + 1) + totals[k + 1]! * SCALE + GAP, height: (totals[k]! - totals[k + 1]!) * SCALE })
)

interface Link {
  /** `c:search` for a channel's flow into the page, `l:picked` for the flow into a step. */
  readonly hit: string
  readonly from: string
  readonly to: string
  readonly color: string
  /** The flow's span at each end, and where it runs. */
  readonly x0: number
  readonly x1: number
  readonly a: number
  readonly b: number
  readonly thickness: number
  /** Each channel's people in the flow, in channel order. */
  readonly counts: ReadonlyArray<number>
}

const links: ReadonlyArray<Link> = (() => {
  const out: Array<Link> = []
  // Channels into the booking page.
  let offset = 0
  for (const c of channelIds) {
    const n = channels[c].steps[0]
    out.push({
      hit: `c:${c}`,
      from: `c:${c}`,
      to: "n:visited",
      color: channels[c].node,
      x0: NODE_W,
      x1: colX(0),
      a: sourceTop[c]!,
      b: stepTop(0) + offset * SCALE,
      thickness: n * SCALE,
      counts: channelIds.map((k) => (k === c ? n : 0))
    })
    offset += n
  }
  // Step to step, and out of the journey.
  for (let k = 0; k < 4; k++) {
    const kept = totals[k + 1]!
    const lost = totals[k]! - kept
    out.push({
      hit: `l:${stepIds[k + 1]}`,
      from: `n:${stepIds[k]}`,
      to: `n:${stepIds[k + 1]}`,
      color: STEP_GREEN,
      x0: colX(k) + NODE_W,
      x1: colX(k + 1),
      a: stepTop(k),
      b: stepTop(k + 1),
      thickness: kept * SCALE,
      counts: channelIds.map((c) => channels[c].steps[k + 1]!)
    })
    out.push({
      hit: `l:${dropIds[k]}`,
      from: `n:${stepIds[k]}`,
      to: `n:${dropIds[k]}`,
      color: DROP_ORANGE,
      x0: colX(k) + NODE_W,
      x1: colX(k + 1),
      a: stepTop(k) + kept * SCALE,
      b: dropNodes[k]!.top,
      thickness: lost * SCALE,
      counts: channelIds.map((c) => channels[c].steps[k]! - channels[c].steps[k + 1]!)
    })
  }
  return out
})()

/** A flow's band between two columns as a path: top edge out, bottom edge back. */
const band = (x0: number, x1: number, a0: number, a1: number, b0: number, b1: number) => {
  const xm = (x0 + x1) / 2
  return `M${x0} ${a0}C${xm} ${a0} ${xm} ${b0} ${x1} ${b0}L${x1} ${b1}C${xm} ${b1} ${xm} ${a1} ${x0} ${a1}Z`
}

const linkPath = (l: Link) => band(l.x0, l.x1, l.a, l.a + l.thickness, l.b, l.b + l.thickness)

/** The part of a flow that belongs to one channel. */
const subPath = (l: Link, channel: ChannelId) => {
  const index = channelIds.indexOf(channel)
  const before = l.counts.slice(0, index).reduce((x, y) => x + y, 0) * SCALE
  const t = l.counts[index]! * SCALE
  return t <= 0 ? "" : band(l.x0, l.x1, l.a + before, l.a + before + t, l.b + before, l.b + before + t)
}

// -----------------------------------------------------------------------------
// Words
// -----------------------------------------------------------------------------

/** Every point the pointer or keyboard can trace, in reading order. */
const options: ReadonlyArray<string> = [
  ...channelIds.map((c) => `c:${c}`),
  ...stepIds.flatMap((id, k) => [`n:${id}`, ...(k < 4 ? [`n:${dropIds[k]}`] : [])])
]

const stepIndex = (hit: string) => stepIds.indexOf(hit.slice(2) as (typeof stepIds)[number])
const dropIndex = (hit: string) => dropIds.indexOf(hit.slice(2) as (typeof dropIds)[number])

const optionLabel = (hit: string): string => {
  if (hit.startsWith("c:")) {
    const c = channels[hit.slice(2) as ChannelId]
    return `${c.name}: ${fmt(c.steps[0])} visitors, ${percent(c.steps[0], totals[0])}% of all visitors. ${fmt(c.steps[4])} attended.`
  }
  const step = stepIndex(hit)
  if (step === 0) return `Visited: ${fmt(totals[0])} people from all channels.`
  if (step > 0) return `${stepNames[step]}: ${fmt(totals[step]!)} people, ${percent(totals[step]!, totals[0])}% of all visitors.`
  return dropSentence(dropIndex(hit))
}

const dropSentence = (k: number) => {
  const lost = totals[k]! - totals[k + 1]!
  const share = `${dropPercent(totals[k + 1]!, totals[k]!)}% of the ${fmt(totals[k]!)} who ${stepVerbs[k]}`
  const lead = ["Left before picking a time", "Left at the details form", "Did not confirm", "Did not attend"][k]!
  return `${lead}: ${fmt(lost)} people, ${share}.`
}

const biggestDrop = (steps: ReadonlyArray<number>) => {
  let at = 0
  for (let k = 1; k < 4; k++) if (steps[k]! - steps[k + 1]! > steps[at]! - steps[at + 1]!) at = k
  return dropPlaces[at]!
}

/** The caption under the header for whatever is traced. */
const caption = (trace: string): string => {
  if (trace === "") return `The biggest drop is at ${biggestDrop(totals)}.`
  if (trace.startsWith("c:")) {
    const c = channels[trace.slice(2) as ChannelId]
    return `${c.name}: ${fmt(c.steps[0])} visited, ${fmt(c.steps[4])} attended, ${percent(c.steps[4], c.steps[0])}%. The biggest drop is at ${biggestDrop(c.steps)}.`
  }
  if (trace.startsWith("l:")) {
    const id = trace.slice(2)
    const k = dropIds.indexOf(id as (typeof dropIds)[number])
    if (k >= 0) return dropSentence(k)
    const s = stepIds.indexOf(id as (typeof stepIds)[number])
    return `${fmt(totals[s]!)} of the ${fmt(totals[s - 1]!)} who ${stepVerbs[s - 1]} went on to ${stepNames[s]!.toLowerCase()}, ${percent(totals[s]!, totals[s - 1]!)}%.`
  }
  return optionLabel(trace)
}

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedChannel: { value: Schema.String },
  Hovered: { hit: Schema.String },
  Clicked: { hit: Schema.String },
  Focused: {},
  Blurred: {},
  Key: { key: Schema.String }
})

const hitOf = (hit: string | null) => (hit !== null && /^[cnl]:/.test(hit) ? hit : "")

const Track = pointerTrack<typeof Message.Type>("JourneyFlowTrack", {
  move: ({ hit }) => Message.Hovered({ hit: hitOf(hit) }),
  leave: () => Message.Hovered({ hit: "" }),
  click: ({ hit }) => (hitOf(hit) === "" ? undefined : Message.Clicked({ hit: hitOf(hit) }))
})

const optionId = (hit: string) => `journey-${hit.replace(":", "-")}`

export const JourneyFlow = Html.component({
  name: "JourneyFlow",
  model: Schema.Struct({
    channel: Schema.String,
    hover: Schema.String,
    focused: Schema.Boolean,
    active: Schema.String,
    pinned: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ channel: "all", hover: "", focused: false, active: "", pinned: "" }),
  update: {
    PickedChannel: ($, { value }) => $.evolve({ channel: value === "all" || value in channels ? value : "all", pinned: "" }),
    Hovered: ($, { hit }) => $.evolve({ hover: hit }),
    Clicked: ($, { hit }) => $.evolve({ pinned: $.model.pinned === hit ? "" : hit, active: hit }),
    Focused: ($) => $.evolve({ focused: true, active: $.model.active === "" ? options[0]! : $.model.active }),
    Blurred: ($) => $.evolve({ focused: false }),
    Key: ($, { key }) => {
      const at = Math.max(0, options.indexOf($.model.active))
      if (key === "Escape") return $.evolve({ pinned: "", active: "", hover: "" })
      if (key === "Enter" || key === " ") return $.evolve({ pinned: $.model.pinned === $.model.active ? "" : $.model.active })
      const next =
        key === "ArrowDown" || key === "ArrowRight" ? at + 1 : key === "ArrowUp" || key === "ArrowLeft" ? at - 1 : key === "Home" ? 0 : key === "End" ? options.length - 1 : at
      return $.evolve({ active: options[Math.min(options.length - 1, Math.max(0, next))]!, hover: "" })
    }
  },
  view: (h, model) => {
    const tab = model.channel
    const trace =
      model.hover !== "" ? model.hover : model.focused && model.active !== "" ? model.active : model.pinned !== "" ? model.pinned : tab !== "all" ? `c:${tab}` : ""
    const tracedChannel = trace.startsWith("c:") ? (trace.slice(2) as ChannelId) : undefined
    const kpiChannel = tracedChannel ?? (tab === "all" ? undefined : (tab as ChannelId))
    const visited = kpiChannel === undefined ? totals[0] : channels[kpiChannel].steps[0]
    const attended = kpiChannel === undefined ? totals[4] : channels[kpiChannel].steps[4]

    const lit = (l: Link): boolean => {
      if (trace === "") return true
      if (trace.startsWith("c:")) return false
      if (trace.startsWith("l:")) return trace === l.hit
      return l.from === trace || l.to === trace
    }

    const linkShapes = links.flatMap((l) => {
      const full = lit(l)
      const dim = trace === "" ? 0.4 : full ? 0.5 : 0.12
      const shapes = [
        h.path
          .key(`link-${l.hit}-${l.to}`)
          .attr("data-hit", l.hit)
          .attrs({ d: linkPath(l), fill: l.color, "fill-opacity": String(dim), class: "motion-safe:transition-[fill-opacity] motion-safe:duration-200" })
      ]
      if (tracedChannel !== undefined) {
        const d = subPath(l, tracedChannel)
        if (d !== "") {
          shapes.push(
            h.path
              .key(`sub-${l.hit}-${l.to}`)
              .attr("data-hit", l.hit)
              .attrs({ d, fill: l.color, "fill-opacity": "0.55", class: "motion-safe:transition-[fill-opacity] motion-safe:duration-200" })
          )
        }
      }
      return shapes
    })

    const place = (n: Node) => ({ left: `${n.x}%`, top: `${n.top}%`, width: `${NODE_W}%`, height: `${n.height}%` })

    const nodeOption = (n: Node, color: string) =>
      h.div
        .key(`node-${n.hit}`)
        .attr("id", optionId(n.hit))
        .attr("role", "option")
        .attr("aria-label", optionLabel(n.hit))
        .attr("aria-selected", trace === n.hit ? "true" : "false")
        .attr("data-hit", n.hit)
        .attr("class", cn("pointer-events-auto absolute cursor-pointer", model.focused && model.active === n.hit ? "outline outline-2 outline-offset-2 outline-foreground" : ""))
        .style({ ...place(n), background: color })

    const valueLine = (n: string, pct: string | undefined) =>
      h.span
        .attr("class", "block")
        .children(h.span.attr("class", "text-foreground").children(n), pct === undefined ? "" : h.span.attr("class", "ml-1 text-muted-foreground").children(`${pct}%`))

    const labelBox = (hit: string, style: Record<string, string>, align: string, name: string, color: string | undefined, value: ReadonlyArray<unknown>) =>
      h.div
        .key(`label-${hit}`)
        .attr("aria-hidden", "true")
        .attr("data-hit", hit)
        .attr("class", cn("pointer-events-auto absolute cursor-pointer whitespace-nowrap text-xs leading-4", align))
        .style(style)
        .children(h.span.attr("class", cn("block", color === undefined ? "text-foreground" : "")).style(color === undefined ? {} : { color }).children(name), ...(value as any[]))

    const labels = [
      ...channelIds.map((c) => {
        const n = sourceNodes[channelIds.indexOf(c)]!
        const steps = channels[c].steps
        return labelBox(n.hit, { left: "0%", top: `${n.top + n.height / 2}%`, transform: "translate(calc(-100% - 10px), -50%)" }, "text-right", channels[c].name, channels[c].text, [
          valueLine(fmt(steps[0]), percent(steps[0], totals[0]))
        ])
      }),
      ...stepNodes.map((n, k) =>
        k < 4
          ? labelBox(
              n.hit,
              { left: `calc(${n.x + NODE_W}% - 6px)`, top: `${n.top}%`, transform: "translate(-100%, calc(-100% - 6px))" },
              "text-right",
              stepNames[k]!,
              k === 0 ? undefined : STEP_TEXT,
              [valueLine(fmt(totals[k]!), k === 0 ? undefined : percent(totals[k]!, totals[0]))]
            )
          : labelBox(n.hit, { left: `calc(${n.x + NODE_W}% + 10px)`, top: `${n.top + n.height / 2}%`, transform: "translateY(-50%)" }, "text-left", stepNames[k]!, STEP_TEXT, [
              valueLine(fmt(totals[k]!), percent(totals[k]!, totals[0]))
            ])
      ),
      ...dropNodes.map((n, k) =>
        labelBox(n.hit, { left: `calc(${n.x + NODE_W}% + 10px)`, top: `${n.top + n.height / 2}%`, transform: "translateY(-50%)" }, "text-left", dropNames[k]!, DROP_TEXT, [
          valueLine(`${MINUS}${fmt(totals[k]! - totals[k + 1]!)}`, dropPercent(totals[k + 1]!, totals[k]!))
        ])
      )
    ]

    const kpi = (key: string, label: string, text: string, border: boolean) =>
      h.div
        .key(`kpi-${key}`)
        .attr("class", cn("px-5 py-4", border ? "border-r border-border" : ""))
        .children(
          h.p.attr("class", "text-sm leading-5 text-muted-foreground").children(label),
          h.p.attr("class", "text-[28px] font-semibold leading-9 text-foreground").children(RollingNumber(h, { key: `kpi-${key}`, text }))
        )

    return Panel(h, { labelledBy: "journey-flow-title" }).children(
      PanelHeader(
        h,
        { id: "journey-flow-title", title: "Booking journey", subtitle: "Oct 2 to Oct 31" },
        RangePicker(h, {
          key: "journey-channel",
          label: "Channel",
          options: [
            { value: "all", label: "All" },
            { value: "search", label: "Search" },
            { value: "ads", label: "Ads" },
            { value: "referral", label: "Referral" }
          ],
          value: tab,
          onChange: (value) => Message.PickedChannel({ value })
        })
      ),
      h.div
        .key("kpis")
        .attr("class", "grid grid-cols-3 border-b border-border")
        .children(
          kpi("visited", "Visited", fmt(visited), true),
          kpi("attended", "Attended", fmt(attended), true),
          kpi("rate", "Attendance rate", `${percent(attended, visited)}%`, false)
        ),
      h.p.key("caption").attr("class", "px-5 pt-5 text-sm leading-5 text-muted-foreground").children(caption(trace)),
      h.div
        .key("diagram")
        .attr("class", "relative mx-5 mb-9 mt-[53px] h-[327px]")
        .onMount(Track({ on: "1" }) as never)
        .children(
          h.div
            .key("plot")
            .attr("class", "absolute inset-y-0 left-24 right-[6.9rem]")
            .children(
              h.svg
                .key("svg")
                .attrs({ viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", class: "absolute inset-0 size-full overflow-visible" })
                .children(...linkShapes),
              h.div
                .key("options")
                .attr("role", "listbox")
                .attr("tabindex", "0")
                .attr("aria-label", "Booking journey by channel. Use the arrow keys to trace a channel or a step, Enter to keep the trace, Escape to clear it.")
                .attr("aria-activedescendant", model.focused && model.active !== "" ? optionId(model.active) : "")
                .attr("class", "pointer-events-none absolute -inset-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring")
                .on("focus", Message.Focused())
                .on("blur", Message.Blurred())
                .on(
                  "keydown",
                  ({ key }) => (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " ", "Escape"].includes(key) ? Message.Key({ key }) : undefined),
                  { preventDefault: true }
                )
                .children(
                  h.div
                    .key("nodes")
                    .attr("class", "absolute inset-2")
                    .children(
                      ...sourceNodes.map((n, i) => nodeOption(n, channels[channelIds[i]!].node)),
                      ...stepNodes.map((n) => nodeOption(n, STEP_GREEN)),
                      ...dropNodes.map((n) => nodeOption(n, DROP_ORANGE))
                    )
                ),
              h.div.key("labels").attr("class", "pointer-events-none absolute inset-0").children(...labels)
            )
        )
    )
  }
})
