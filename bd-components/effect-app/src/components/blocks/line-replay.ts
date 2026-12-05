// Day replay: one day of visits to a booking page, played against a typical day.
// Play and pause, scrub, speed, and a stop at each key moment. Every ten minutes is
// one step; the stats, the playhead and the list of moments follow the step.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { define, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import PauseNode from "lucide/dist/esm/icons/pause.js"
import PlayNode from "lucide/dist/esm/icons/play.js"
import { behavior } from "@/components/ui/_ai-shared"
import { BLUE, fmtInt, fmtSignedPct, MetricCard, MetricHeader, RangePicker, rng } from "./_metrics"
import { RollingNumber } from "./_roll"

const PlayIcon = define("play", PlayNode)
const PauseIcon = define("pause", PauseNode)

const ORANGE = "oklch(0.78 0.15 55)"

// -----------------------------------------------------------------------------
// Sample data: 144 steps of ten minutes. Typical Thursday: a morning peak, a lunch
// shoulder and an evening peak. Today follows it with noise, plus four things that
// happened (the moments below).
// -----------------------------------------------------------------------------

const STEPS = 144
const LAST = STEPS - 1

const hhmm = (step: number) => {
  const m = step * 10
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
}

const g = (x: number, c: number, s: number) => Math.exp(-((x - c) ** 2) / (2 * s * s))

const typical: ReadonlyArray<number> = Array.from({ length: STEPS }, (_, i) => {
  const t = i / 6
  return Math.round(14 + 172 * g(t, 9.6, 1.75) + 118 * g(t, 13.4, 1.5) + 140 * g(t, 18.7, 1.45))
})

interface Moment {
  readonly step: number
  readonly title: string
  readonly text: string
}

const moments: ReadonlyArray<Moment> = [
  { step: 43, title: "Reminder texts sent", text: "Patients opened tomorrow's reminders and rebooked at once." },
  { step: 72, title: "Lunch lull", text: "Front desks paused and fewer people booked by phone link." },
  { step: 109, title: "Evening rush", text: "After work, bookings ran well above a usual evening." },
  { step: 124, title: "Payment step slowed", text: "Card checks took longer for 20 minutes, and people left." }
]

const today: ReadonlyArray<number> = (() => {
  const next = rng(2024)
  const out = typical.map((base, i) => {
    const noise = (next() - 0.5) * 2
    let v = base * (1 + 0.07 * noise)
    v += 290 * g(i, 43, i < 43 ? 1.8 : 3.6)
    v *= 1 - 0.5 * g(i, 72, 4)
    v += 165 * g(i, 109, 5)
    v *= 1 - 0.93 * g(i, 125, 1.4)
    return Math.max(3, Math.round(v))
  })
  out[0] = 19
  out[43] = 372
  out[123] = 34
  out[124] = 6
  out[125] = 5
  out[126] = 9
  return out
})()

const YMAX = Math.max(...today) * 1.03

const momentAt = new Map(moments.map((m, i) => [m.step, i]))

// -----------------------------------------------------------------------------
// Paths
// -----------------------------------------------------------------------------

/** A cardinal spline through the points, as cubic Beziers. */
const smooth = (pts: ReadonlyArray<readonly [number, number]>) => {
  if (pts.length === 0) return ""
  if (pts.length === 1) return `M ${pts[0]![0]} ${pts[0]![1]}`
  let d = `M ${pts[0]![0].toFixed(3)} ${pts[0]![1].toFixed(3)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!
    const p1 = pts[i]!
    const p2 = pts[i + 1]!
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!
    const t = 1 / 6
    const y = (v: number) => Math.min(100, Math.max(0, v)).toFixed(3)
    d += ` C ${(p1[0] + (p2[0] - p0[0]) * t).toFixed(3)} ${y(p1[1] + (p2[1] - p0[1]) * t)} ${(p2[0] - (p3[0] - p1[0]) * t).toFixed(3)} ${y(p2[1] - (p3[1] - p1[1]) * t)} ${p2[0].toFixed(3)} ${p2[1].toFixed(3)}`
  }
  return d
}

const px = (i: number) => (i / LAST) * 100
const py = (v: number) => 100 - (v / YMAX) * 100

const typicalPath = smooth(typical.map((v, i) => [px(i), py(v)] as const))

// -----------------------------------------------------------------------------
// Behaviors
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Toggled: {},
  Tick: {},
  Seeked: { to: Schema.Number },
  Sped: { speed: Schema.String },
  Jumped: { index: Schema.Number }
})

/** One step every tenth of a second at 1x; runs only while playing. */
const Clock = behavior(
  "LineReplayClock",
  { playing: Schema.Boolean, speed: Schema.Number },
  ({ args, send }) => {
    if (!args.playing) return
    const id = setInterval(() => send(Message.Tick() as never), 100 / args.speed)
    return () => clearInterval(id)
  }
)

/** The slider thumb's name and value text, which the slider does not set itself. */
const Labels = behavior("LineReplayLabels", { label: Schema.String, value: Schema.String }, ({ node, args }) => {
  const thumb = node.querySelector<HTMLElement>("[role=slider]")
  thumb?.setAttribute("aria-label", args.label)
  thumb?.setAttribute("aria-valuetext", args.value)
})

const SLIDER_CLASS =
  "h-4 [&>span:first-child]:h-1.5 [&>span:first-child]:bg-border [&_[role=slider]]:size-4 [&_[role=slider]]:border [&_[role=slider]]:shadow-sm [&_[role=slider]]:ring-offset-0 [&_[role=slider]]:ring-ring/50 [&_[role=slider]]:hover:ring-4 [&_[role=slider]]:focus-visible:ring-4"

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Stat = (h: Html.H<any>, o: { readonly label: string; readonly children: ReadonlyArray<unknown>; readonly last?: boolean }) =>
  h.div
    .attr("class", cn("min-w-0 border-border px-5 py-4", !o.last && "border-r"))
    .children(
      h.p.attr("class", "text-sm leading-5 text-muted-foreground").children(o.label),
      h.p.attr("class", "mt-1 flex items-baseline gap-2 text-xl font-semibold leading-7 text-foreground").children(...(o.children as any[]))
    )

export const LineReplay = Html.component({
  name: "LineReplay",
  model: Schema.Struct({ step: Schema.Number, playing: Schema.Boolean, speed: Schema.String }),
  message: Message
}).make({
  init: () => ({ step: 0, playing: false, speed: "1" }),
  update: {
    Toggled: ($) =>
      $.model.playing
        ? $.evolve({ playing: false })
        : $.evolve({ playing: true, step: $.model.step >= LAST ? 0 : $.model.step }),
    Tick: ($) => {
      if (!$.model.playing) return $
      const step = Math.min(LAST, $.model.step + 1)
      // Stop at the end of the day and at each key moment.
      return $.evolve({ step, playing: step < LAST && !momentAt.has(step) })
    },
    Seeked: ($, { to }) => $.evolve({ step: Math.min(LAST, Math.max(0, Math.round(to))), playing: false }),
    Sped: ($, { speed }) => $.evolve({ speed }),
    Jumped: ($, { index }) => $.evolve({ step: moments[index]!.step, playing: false })
  },
  view: (h, model) => {
    const step = model.step
    const now = today[step]!
    const base = typical[step]!
    const against = ((now - base) / base) * 100
    let peak = 0
    for (let i = 1; i <= step; i++) if (today[i]! > today[peak]!) peak = i
    const reached = moments.map((m) => m.step <= step)
    const current = moments.findIndex((m) => m.step === step)

    const slice = today.slice(0, step + 1).map((v, i) => [px(i), py(v)] as const)
    const line = smooth(slice)
    const area = slice.length > 1 ? `${line} L ${px(step).toFixed(3)} 100 L 0 100 Z` : ""
    const x = px(step)
    const flip = x > 62

    const status =
      model.playing
        ? "Playing"
        : current >= 0
          ? `Stopped at ${hhmm(step)}, ${moments[current]!.title}. ${now} on the page against ${base} on a typical day.`
          : `${hhmm(step)}, ${now} on the page against ${base} on a typical day.`

    return MetricCard(h).attr("aria-labelledby", "line-replay-title").onMount(Clock({ playing: model.playing, speed: Number(model.speed) })).children(
      MetricHeader(
        h,
        { id: "line-replay-title", title: "Booking page, Thursday replay", subtitle: "People on the page every ten minutes, against a typical Thursday" },
        h.p
          .attr("class", "flex items-center gap-3 text-xs text-muted-foreground")
          .attr("aria-hidden", "true")
          .children(
            h.span.attr("class", "flex items-center gap-1.5").children(h.span.attr("class", "h-0 w-3 border-t-2").style({ borderColor: BLUE }), "Today"),
            h.span.attr("class", "flex items-center gap-1.5").children(h.span.attr("class", "h-0 w-3 border-t border-dashed border-muted-foreground"), "Typical")
          )
      ),
      h.div
        .attr("class", "grid grid-cols-4 border-b border-border")
        .children(
          Stat(h, { label: "Time", children: [RollingNumber(h, { key: "lr-time", text: hhmm(step) })] }),
          Stat(h, { label: "On the page", children: [RollingNumber(h, { key: "lr-now", text: fmtInt(now) })] }),
          Stat(h, { label: "Against typical", children: [RollingNumber(h, { key: "lr-against", text: fmtSignedPct(against, 1) })] }),
          Stat(h, {
            label: "Peak so far",
            last: true,
            children: [
              RollingNumber(h, { key: "lr-peak", text: fmtInt(today[peak]!) }),
              h.span.attr("class", "text-xs font-normal text-muted-foreground").children(`at ${hhmm(peak)}`)
            ]
          })
        ),
      h.p.attr("role", "status").attr("class", "sr-only").children(status),
      h.div
        .attr("class", "grid grid-cols-[1fr_15.75rem]")
        .children(
          h.div
            .attr("class", "min-w-0 px-5 pb-5 pt-5")
            .children(
              h.div
                .attr("class", "relative h-[16rem]")
                .attr("data-chart", "")
                .children(
                  ...[0, 1, 2, 3].map((k) =>
                    h.div.key(`grid-${k}`).attr("class", "pointer-events-none absolute inset-x-0 border-t border-border/70").style({ top: `${(k / 3) * 100}%` })
                  ),
                  h.svg
                    .attr("viewBox", "0 0 100 100")
                    .attr("preserveAspectRatio", "none")
                    .attr("role", "img")
                    .attr("aria-label", "People on the booking page today against a typical Thursday, in ten minute steps")
                    .attr("class", "absolute inset-0 size-full overflow-visible")
                    .children(
                      h.path.key("typical").attrs({
                        d: typicalPath,
                        fill: "none",
                        stroke: "var(--muted-foreground)",
                        "stroke-width": "1.25",
                        "stroke-dasharray": "3 3",
                        "vector-effect": "non-scaling-stroke"
                      }),
                      area ? h.path.key("area").attrs({ d: area, fill: BLUE, "fill-opacity": "0.12", stroke: "none" }) : null,
                      h.path.key("today").attrs({
                        d: line,
                        fill: "none",
                        stroke: BLUE,
                        "stroke-width": "2",
                        "stroke-linejoin": "round",
                        "vector-effect": "non-scaling-stroke"
                      })
                    ),
                  h.div.key("playhead").attr("class", "pointer-events-none absolute inset-y-0 w-px bg-foreground/40").style({ left: `${x}%` }),
                  ...moments.map((m, i) =>
                    reached[i]
                      ? h.span
                        .key(`mark-${i}`)
                        .attr("aria-hidden", "true")
                        .attr(
                          "class",
                          "pointer-events-none absolute grid size-[18px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[10px] font-semibold leading-none text-black ring-2 ring-card"
                        )
                        .style({ left: `${px(m.step)}%`, top: `${py(today[m.step]!)}%`, background: ORANGE })
                        .children(String(i + 1))
                      : null
                  ),
                  h.span
                    .key("point")
                    .attr("aria-hidden", "true")
                    .attr("class", "pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-card")
                    .style({ left: `${x}%`, top: `${py(now)}%`, borderColor: BLUE }),
                  h.div
                    .key("tip")
                    .attr("aria-hidden", "true")
                    .attr("class", "pointer-events-none absolute z-10 w-[8.5rem] rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg")
                    .style({
                      ...(flip ? { right: `calc(${100 - x}% + 16px)` } : { left: `calc(${x}% + 16px)` }),
                      bottom: `calc(${100 - py(now)}% - 6px)`
                    })
                    .children(
                      h.p.attr("class", "mb-1.5 tabular-nums text-muted-foreground").children(hhmm(step)),
                      h.p.attr("class", "flex items-center justify-between gap-2").children(
                        h.span.attr("class", "flex items-center gap-1.5 text-muted-foreground").children(h.span.attr("class", "h-0 w-2.5 border-t-2").style({ borderColor: BLUE }), "Today"),
                        h.span.attr("class", "font-medium tabular-nums").children(fmtInt(now))
                      ),
                      h.p.attr("class", "mt-1 flex items-center justify-between gap-2").children(
                        h.span.attr("class", "flex items-center gap-1.5 text-muted-foreground").children(h.span.attr("class", "h-0 w-2.5 border-t border-dashed border-muted-foreground"), "Typical"),
                        h.span.attr("class", "font-medium tabular-nums").children(fmtInt(base))
                      )
                    )
                ),
              h.div
                .attr("class", "mt-2 flex justify-between text-xs tabular-nums text-muted-foreground")
                .attr("aria-hidden", "true")
                .children(h.span.children("00:00"), h.span.children("12:00"), h.span.children(hhmm(LAST))),
              h.div
                .attr("class", "mt-5 flex items-center gap-4")
                .children(
                  Button(h, { size: "icon" })
                    .attr("aria-label", model.playing ? "Pause" : step >= LAST ? "Replay the day" : "Play")
                    .class("size-9 shrink-0 rounded-lg")
                    .on("click", Message.Toggled())
                    .children(Icon(h, model.playing ? PauseIcon : PlayIcon, { className: "size-4" })),
                  h.div
                    .attr("class", "min-w-0 flex-1")
                    .onMount(Labels({ label: `Time of day, ${hhmm(step)}`, value: hhmm(step) }))
                    .children(
                      Slider(h, {
                        key: "line-replay-scrub",
                        className: SLIDER_CLASS,
                        value: [step],
                        min: 0,
                        max: LAST,
                        step: 1,
                        onValueChange: (v) => Message.Seeked({ to: v[0] ?? 0 })
                      })
                    ),
                  RangePicker(h, {
                    key: "line-replay-speed",
                    label: "Speed",
                    options: [
                      { value: "1", label: "1x" },
                      { value: "2", label: "2x" },
                      { value: "4", label: "4x" }
                    ],
                    value: model.speed,
                    onChange: (speed) => Message.Sped({ speed })
                  })
                )
            ),
          h.aside
            .attr("aria-labelledby", "line-replay-moments")
            .attr("class", "border-l border-border px-5 py-5")
            .children(
              h.h3.attr("id", "line-replay-moments").attr("class", "text-sm font-medium text-foreground").children("Key moments"),
              h.ol
                .attr("class", "mt-4 flex flex-col gap-1")
                .children(
                  ...moments.map((m, i) =>
                    h.li
                      .key(`moment-${i}`)
                      .children(
                        h.button
                          .attr("type", "button")
                          .attr("aria-current", current === i ? "step" : undefined)
                          .attr(
                            "class",
                            "flex w-full items-start gap-3 rounded-lg px-1 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60 hover:bg-muted/50"
                          )
                          .on("click", Message.Jumped({ index: i }))
                          .children(
                            h.span
                              .attr("aria-hidden", "true")
                              .attr(
                                "class",
                                cn(
                                  "mt-px grid size-[22px] shrink-0 place-items-center rounded-full border text-xs tabular-nums motion-safe:transition-colors",
                                  reached[i] ? "border-transparent font-semibold text-black" : "border-border text-muted-foreground"
                                )
                              )
                              .style(reached[i] ? { background: ORANGE } : {})
                              .children(String(i + 1)),
                            h.span
                              .attr("class", "min-w-0")
                              .children(
                                h.span.attr("class", cn("block text-sm leading-5", reached[i] ? "font-medium text-foreground" : "text-foreground")).children(`${hhmm(m.step)} ${m.title}`),
                                h.span
                                  .attr("class", "grid motion-safe:transition-[grid-template-rows] duration-300")
                                  .style({ gridTemplateRows: reached[i] ? "1fr" : "0fr" })
                                  .attr("inert", reached[i] ? undefined : "")
                                  .children(
                                    h.span
                                      .attr("class", "overflow-hidden")
                                      .children(h.span.attr("class", "block pt-1 text-xs leading-4 text-muted-foreground").children(m.text))
                                  )
                              )
                          )
                      )
                  )
                )
            )
        )
    )
  }
})
