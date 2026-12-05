// Budget alert: set a monthly budget, drag the alert line on the spend bar
// (or move it with the arrow keys), and choose who hears about it.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { CircleMinusIcon, MailIcon, MessageSquareIcon, MessageSquareTextIcon } from "./_plans-icons"

const SPENT = 84
const FORECAST = 229
const CLINIC = "Harbour Street clinic"
const MIN_PCT = 5
const MAX_PCT = 100

interface Channel {
  readonly id: string
  readonly title: string
  readonly detail: string
  readonly icon: typeof MailIcon
  /** How the channel reads in "To ...", or undefined for a setting that is not a channel. */
  readonly short?: string
}

const rows: ReadonlyArray<Channel> = [
  { id: "email", title: "Email", detail: "billing@harbourstreet.clinic", icon: MailIcon, short: "email" },
  { id: "chat", title: "Team chat", detail: "#front-desk", icon: MessageSquareIcon, short: "team chat" },
  { id: "text", title: "Text message", detail: "+44 7700 900 412", icon: MessageSquareTextIcon, short: "text" },
  { id: "stop", title: "Hard stop", detail: "Pause reminder texts once the budget is spent.", icon: CircleMinusIcon }
]

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`

const Message = UiSchema.TaggedEnum({
  EditedBudget: { value: Schema.String },
  MovedAlert: { pct: Schema.Number },
  NudgedAlert: { delta: Schema.Number },
  ToggledRow: { id: Schema.String, on: Schema.Boolean }
})

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/**
 * Pointer drag on the spend bar. `scale` is bar length over budget, so the
 * pointer's place along the bar becomes a percent of the budget.
 */
const AlertDrag = Mount.makeStream(
  "SpendAlertDrag",
  { args: { scale: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root: HTMLElement = node
        let scale = first.scale
        let dragging = false
        const pctAt = (event: PointerEvent) => {
          const box = root.getBoundingClientRect()
          const fraction = clamp((event.clientX - box.left) / box.width, 0, 1)
          return clamp(Math.round(fraction * scale * 100), MIN_PCT, MAX_PCT)
        }
        const down = (event: PointerEvent) => {
          if (event.button !== 0) return
          dragging = true
          root.setPointerCapture(event.pointerId)
          event.preventDefault()
          root.querySelector<HTMLElement>("[role=slider]")?.focus({ preventScroll: true })
          Queue.offerUnsafe(queue, Message.MovedAlert({ pct: pctAt(event) }))
        }
        const move = (event: PointerEvent) => {
          if (dragging) Queue.offerUnsafe(queue, Message.MovedAlert({ pct: pctAt(event) }))
        }
        const up = (event: PointerEvent) => {
          dragging = false
          if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId)
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener("pointerdown", down)
            root.addEventListener("pointermove", move)
            root.addEventListener("pointerup", up)
            root.addEventListener("pointercancel", up)
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener("pointerdown", down)
              root.removeEventListener("pointermove", move)
              root.removeEventListener("pointerup", up)
              root.removeEventListener("pointercancel", up)
            })
        )
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              scale = next.scale
            })
          )
        )
      })
    )
)

export const SpendAlert = Html.component({
  name: "SpendAlertBlock",
  model: Schema.Struct({
    budget: Schema.String,
    alertPct: Schema.Number,
    on: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ budget: "200", alertPct: 80, on: ["email", "chat"] }),
  update: {
    EditedBudget: ($, { value }) => $.evolve({ budget: value.replace(/[^0-9]/g, "").slice(0, 6) }),
    MovedAlert: ($, { pct }) => $.evolve({ alertPct: clamp(pct, MIN_PCT, MAX_PCT) }),
    NudgedAlert: ($, { delta }) => $.evolve({ alertPct: clamp($.model.alertPct + delta, MIN_PCT, MAX_PCT) }),
    ToggledRow: ($, { id, on }) =>
      $.evolve({ on: on ? ($.model.on.includes(id) ? $.model.on : [...$.model.on, id]) : $.model.on.filter((x) => x !== id) })
  },
  view: (h, model) => {
    const budget = Math.max(1, Number.parseInt(model.budget, 10) || 0)
    const alertAmount = Math.round((budget * model.alertPct) / 100)
    const barMax = Math.max(FORECAST, budget, SPENT)
    const at = (dollars: number) => `${(dollars / barMax) * 100}%`
    const status = SPENT >= budget
      ? { label: "Over budget", variant: "error" as const }
      : FORECAST > budget
      ? { label: "Alert likely", variant: "warning-light" as const }
      : { label: "On track", variant: "success-light" as const }
    const channels = rows.filter((r) => r.short !== undefined && model.on.includes(r.id)).map((r) => r.short as string)
    const ticks = [25, 50, 75, 100]

    const stat = (label: string, value: string, className = "") =>
      h.div.attr("class", "flex flex-col gap-0.5 text-center").children(
        h.span.attr("class", "text-sm text-muted-foreground").children(label),
        h.span.attr("class", cn("text-lg font-semibold tabular-nums text-foreground", className)).children(RollingNumber(h, { key: `stat-${label}`, text: value }))
      )

    const onKey = ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
      const step = shift ? 10 : 1
      if (key === "ArrowRight" || key === "ArrowUp") return Message.NudgedAlert({ delta: step })
      if (key === "ArrowLeft" || key === "ArrowDown") return Message.NudgedAlert({ delta: -step })
      if (key === "PageUp") return Message.NudgedAlert({ delta: 10 })
      if (key === "PageDown") return Message.NudgedAlert({ delta: -10 })
      if (key === "Home") return Message.MovedAlert({ pct: MIN_PCT })
      if (key === "End") return Message.MovedAlert({ pct: MAX_PCT })
      return undefined
    }

    const bar = h.div.attr("class", "mt-4").children(
      h.div.attr("class", "relative").style({ width: "91%" }).children(
        h.div
          .attr("class", "relative h-10 cursor-pointer touch-none select-none")
          .onMount(AlertDrag({ scale: barMax / budget }))
          .children(
            h.div.attr("class", "absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-blue-400/25").children(
              h.div.attr("class", "absolute inset-y-0 left-0 bg-blue-400").style({ width: at(SPENT) }),
              ticks.map((t) =>
                h.span
                  .key(`tick-${t}`)
                  .attr("aria-hidden", "true")
                  .attr("class", cn("absolute inset-y-0 w-px", t === 100 ? "bg-foreground" : "bg-background/70"))
                  .style({ left: at((budget * t) / 100) })
              )
            ),
            h.div
              .attr("role", "slider")
              .attr("tabindex", "0")
              .attr("aria-label", "Alert threshold")
              .attr("aria-orientation", "horizontal")
              .attr("aria-valuemin", String(MIN_PCT))
              .attr("aria-valuemax", String(MAX_PCT))
              .attr("aria-valuenow", String(model.alertPct))
              .attr("aria-valuetext", `${model.alertPct}% of the budget, ${usd(alertAmount)}`)
              .attr(
                "class",
                "group absolute top-0 h-10 w-6 -translate-x-1/2 cursor-grab outline-none active:cursor-grabbing"
              )
              .style({ left: at(alertAmount) })
              .on("keydown", onKey, { preventDefault: true })
              .children(
                h.span.attr("class", "absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-violet-300"),
                h.span.attr(
                  "class",
                  "absolute left-1/2 top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-violet-300 bg-background " +
                    "group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-card"
                )
              )
          ),
        h.div.attr("class", "relative mt-1 h-5").attr("aria-hidden", "true").children(
          ticks.map((t) =>
            h.span
              .key(`tick-label-${t}`)
              .attr("class", "absolute -translate-x-1/2 text-xs text-muted-foreground")
              .style({ left: at((budget * t) / 100) })
              .children(`${t}%`)
          )
        )
      ),
      h.ul.attr("class", "mt-2 flex items-center gap-4 text-xs text-muted-foreground").children(
        h.li.attr("class", "flex items-center gap-1.5").children(
          h.span.attr("class", "size-2.5 rounded-full bg-blue-400"),
          `Spent, ${usd(SPENT)}`
        ),
        h.li.attr("class", "flex items-center gap-1.5").children(
          h.span.attr("class", "size-2.5 rounded-full bg-blue-400/25"),
          `Forecast, ${usd(FORECAST)}`
        ),
        h.li.attr("class", "flex items-center gap-1.5").children(
          h.span.attr("class", "h-2.5 w-0.5 rounded-full bg-violet-300"),
          `Alert, ${usd(alertAmount)}`
        )
      )
    )

    return Card(h, { className: "w-full" }).attr("aria-label", "Reminder text budget").children(
      h.div.attr("class", "flex items-start justify-between gap-4 border-b border-border px-5 py-3.5").children(
        h.div.children(
          h.h2.attr("class", "text-base font-semibold text-foreground").children("Reminder text budget"),
          h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children("Harbour Street clinic, every practitioner")
        ),
        Badge(h, { variant: status.variant, size: "lg", className: status.variant === "warning-light" ? "bg-yellow-400/15 text-yellow-300" : "" }).attr("role", "status").children(status.label)
      ),
      h.div.attr("class", "px-5 pb-6 pt-5").children(
        h.div.attr("class", "flex items-start justify-between gap-6").children(
          h.div.children(
            Label(h, { htmlFor: "spend-alert-budget", className: "text-sm font-medium text-foreground" }).children("Monthly budget"),
            h.div.attr("class", "mt-2 flex items-center gap-2").children(
              h.span.attr("class", "text-muted-foreground").attr("aria-hidden", "true").children("$"),
              Input(h, { className: "h-9 w-[6.875rem] border-transparent bg-background text-base tabular-nums" })
                .attr("id", "spend-alert-budget")
                .attr("inputmode", "numeric")
                .attr("autocomplete", "off")
                .value(model.budget)
                .on("input", ({ value }: { readonly value: string }) => Message.EditedBudget({ value }))
            ),
            h.p.attr("class", "mt-1.5 text-xs text-muted-foreground").children("Resets on Dec 1")
          ),
          h.div.attr("class", "flex items-start gap-6 pr-1 pt-4").children(
            stat("Spent", usd(SPENT)),
            stat("Forecast", usd(FORECAST)),
            stat("Alert at", `${model.alertPct}%`, "text-violet-400")
          )
        ),
        bar,
        h.h3.attr("class", "mt-6 text-sm font-medium text-foreground").children("Send the alert to"),
        h.ul.attr("class", "mt-3 flex flex-col").children(
          rows.map((r, i) =>
            h.li
              .key(r.id)
              .attr("class", cn("flex items-center gap-4 py-3", i < rows.length - 1 && "border-b border-border"))
              .children(
                Icon(h, r.icon, { size: 14, className: "ml-1.5 shrink-0 text-foreground" }),
                h.div.attr("class", "flex min-w-0 flex-1 flex-col").children(
                  h.span.attr("id", `spend-alert-row-${r.id}`).attr("class", "text-sm font-medium text-foreground").children(r.title),
                  h.span.attr("class", "text-xs text-muted-foreground").children(r.detail)
                ),
                Switch(h, {
                  key: `spend-alert-${r.id}`,
                  checked: model.on.includes(r.id),
                  onCheckedChange: (on) => Message.ToggledRow({ id: r.id, on }),
                  attrs: { "aria-labelledby": `spend-alert-row-${r.id}` }
                })
              )
          )
        ),
        h.h3.attr("class", "mt-6 text-sm font-medium text-foreground").children("Message preview"),
        h.div.attr("class", "mt-3 rounded-lg border border-border px-4 py-3").attr("aria-live", "polite").children(
          h.p.attr("class", "text-xs text-muted-foreground").children(
            channels.length === 0 ? "No channel is on" : `To ${channels.join(", ")}`
          ),
          h.p.attr("class", "mt-1 text-sm text-foreground").children(
            `${CLINIC} has reached ${model.alertPct}% (${usd(alertAmount)}) of its ${usd(budget)} reminder text budget for November. At this pace the month ends near ${usd(FORECAST)}.`
          )
        )
      )
    )
  }
})
