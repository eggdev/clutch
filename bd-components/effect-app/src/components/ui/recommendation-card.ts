import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { FADE_IN, installCss } from "./_ai-shared.ts"

// RecommendationCard: agent suggestion with a confidence meter and actions.
// The card holds its shape. Pressing "Alternatives" opens a drawer listing
// the other options; picking one promotes it to the recommendation. The
// primary action confirms.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// Usage:
//   RecommendationCard(h, { key: "restock" })
//   RecommendationCard(h, { key: "custom", question: "...", options: [...], onAccept: (option) => Msg })

installCss("bui-recommendation-card-keyframes", FADE_IN)

type Child = any

export interface RecommendationOption {
  readonly key: string
  /** The recommendation's text; built by the card with its own `h`. */
  readonly body: (h: Html.H<never>) => Child
  readonly short: string
  /** Confidence bars lit, 0 to 3. */
  readonly signal: number
  readonly label: string
  readonly cta: string
}

const codeChip = "rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[0.75rem] text-primary"

const DEFAULT_OPTIONS: ReadonlyArray<RecommendationOption> = [
  {
    key: "high",
    body: (h) => [
      "Reorder waffle cones from ",
      h.code.attr("class", codeChip).children("cone_king"),
      " with lead time ",
      h.code.attr("class", codeChip).children("7_days"),
      "."
    ],
    short: "Reorder from cone_king, 7-day lead",
    signal: 3,
    label: "High confidence",
    cta: "Accept"
  },
  {
    key: "review",
    body: (h) => [
      "Switch vanilla to ",
      h.code.attr("class", codeChip).children("vanilla_madagascar"),
      " for peak season."
    ],
    short: "Switch to vanilla_madagascar",
    signal: 2,
    label: "Needs review",
    cta: "Configure"
  },
  {
    key: "none",
    body: (h) => [
      "Fall back to a ",
      h.span.attr("class", "font-medium text-foreground").children("full restock"),
      " across every SKU."
    ],
    short: "Full restock across every SKU",
    signal: 0,
    label: "No signal",
    cta: "Accept full restock"
  }
]

const SIGNAL_TONES = ["var(--muted-foreground)", "var(--chart-4)", "var(--chart-2)"]

const Meter = <M>(h: Html.H<M>, signal: number) => {
  const tone = signal >= 3 ? SIGNAL_TONES[2]! : signal >= 1 ? SIGNAL_TONES[1]! : SIGNAL_TONES[0]!
  return h.span.attr("class", "flex items-end gap-0.5").attr("aria-hidden", "true").children(
    [0, 1, 2].map((bar) =>
      h.span
        .key(String(bar))
        .attr("class", "w-1 rounded-full transition-colors duration-slow")
        .style({ height: "10px", background: bar < signal ? tone : "var(--border)" })
    )
  )
}

const RecommendationMessage = UiSchema.TaggedEnum({
  Picked: { index: Schema.Number },
  Toggled: {},
  Accepted: { index: Schema.Number }
})

const RecommendationEvents = UiSchema.TaggedEnum({ Accept: { index: Schema.Number } })

export const RecommendationCardComponent = Html.component({
  name: "RecommendationCard",
  props: Schema.Struct({
    question: Schema.String,
    options: Schema.Any,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ selected: Schema.Number, open: Schema.Boolean, accepted: Schema.Boolean }),
  message: RecommendationMessage,
  events: RecommendationEvents
}).make({
  init: () => ({ selected: 0, open: false, accepted: false }),
  update: {
    Picked: ($, { index }) => $.evolve({ selected: index, accepted: false, open: false }),
    Toggled: ($) => $.evolve({ open: !$.model.open }),
    Accepted: ($, { index }) => $.evolve({ accepted: true }).emit(RecommendationEvents.Accept({ index }))
  },
  view: (h, model) => {
    const { question, className } = h.props
    const options = h.props.options as ReadonlyArray<RecommendationOption>
    const { selected, open, accepted } = model
    const active = options[selected]!
    const others = options.map((o, i) => ({ o, i })).filter(({ i }) => i !== selected)

    return h.div
      .attr("class", cn("w-full max-w-[23.75rem] overflow-hidden rounded-xl border border-border bg-card shadow-sm", className))
      .children(
        h.div.attr("class", "p-3.5").children(
          h.span.attr("class", "text-[0.8125rem] font-semibold text-foreground").children(question),
          h.p
            .key(active.key)
            .attr("class", "mt-1.5 min-h-12 text-[0.8125rem] leading-relaxed text-foreground/70")
            .style({ animation: "bui-fade-in 180ms ease-out both" })
            .children(active.body(h as any))
        ),
        // alternatives drawer
        h.div
          .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
          .style({
            gridTemplateRows: open ? "1fr" : "0fr",
            opacity: open ? "1" : "0",
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
          })
          .children(
            h.div.attr("class", "overflow-hidden").children(
              h.div.attr("class", "border-t border-border bg-muted/40 px-2 py-2").children(
                h.p.attr("class", "px-1.5 pb-1 text-[0.6875rem] font-medium text-muted-foreground").children("Other options"),
                others.map(({ o, i }) =>
                  h.button
                    .key(o.key)
                    .attr("type", "button")
                    .on("click", RecommendationMessage.Picked({ index: i }))
                    .attr(
                      "class",
                      "flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    )
                    .children(
                      Meter(h, o.signal),
                      h.span.attr("class", "min-w-0 flex-1 truncate text-[0.7813rem] text-foreground").children(o.short),
                      h.span.attr("class", "shrink-0 text-[0.6875rem] text-muted-foreground").children(o.label)
                    )
                )
              )
            )
          ),
        h.div.attr("class", "flex items-center justify-between gap-3 border-t border-border bg-muted/40 px-3.5 py-2.5").children(
          h.span.attr("class", "flex items-center gap-2").children(
            Meter(h, active.signal),
            h.span.attr("class", "text-[0.7813rem] font-medium text-foreground/70").children(active.label)
          ),
          h.span.attr("class", "flex items-center gap-2").children(
            h.button
              .attr("type", "button")
              .attr("aria-expanded", open ? "true" : "false")
              .on("click", RecommendationMessage.Toggled())
              .attr(
                "class",
                cn(
                  "h-7 rounded-md border border-border px-2.5 text-[0.7813rem] font-medium shadow-sm transition-[background-color,transform] duration-fast active:scale-[0.96]",
                  open ? "bg-accent text-foreground" : "bg-card text-foreground hover:bg-accent"
                )
              )
              .children("Alternatives"),
            h.button
              .attr("type", "button")
              .on("click", RecommendationMessage.Accepted({ index: selected }))
              .attr(
                "class",
                cn(
                  "h-7 rounded-md px-3 text-[0.7813rem] font-medium shadow-[inset_0_0.0625rem_0_oklch(1_0_0/0.14)] transition-[background-color,transform,opacity] duration-fast active:scale-[0.96]",
                  accepted ? "bg-[color:var(--chart-2)] text-background" : "bg-primary text-primary-foreground hover:opacity-90"
                )
              )
              .children(accepted ? "Accepted" : active.cta)
          )
        )
      )
  }
})

export interface RecommendationCardOptions<M> {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
  readonly question?: string | undefined
  readonly options?: ReadonlyArray<RecommendationOption> | undefined
  readonly className?: string | undefined
  readonly onAccept?: ((option: RecommendationOption) => M | undefined) | undefined
}

const RecommendationCard = <M>(h: Html.H<M>, options: RecommendationCardOptions<M> = {}) => {
  const list = options.options ?? DEFAULT_OPTIONS
  return RecommendationCardComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      question: options.question ?? "Want me to place this restock order?",
      options: list,
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: {
      Accept: ({ index }) => {
        const option = list[index]
        return option === undefined ? undefined : options.onAccept?.(option)
      }
    }
  })
}

export { RecommendationCard }
