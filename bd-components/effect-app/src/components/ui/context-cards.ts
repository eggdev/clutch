import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_IN, FADE_UP, installCss, rawSvg, shape } from "./_ai-shared.ts"

// ContextCards: retrieved knowledge chunks with their sources. Cards enter
// once, source chips pop in after, then everything remains available.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// The original shows the chips 700 ms after it mounts (a `setTimeout` in an
// effect). A mount on the root does the same.

installCss("bui-context-cards-keyframes", `${FADE_IN}\n${FADE_UP}`)

export interface ContextChunk {
  readonly title: string
  readonly chars: string
  readonly body: string
  readonly source: string
  /** File kind badge, e.g. "PDF" or "CSV". */
  readonly badge: string
}

const DEFAULT_CHUNKS: ReadonlyArray<ContextChunk> = [
  {
    title: "Vendor onboarding rule",
    chars: "290 characters",
    body: "Cold-chain certification must be verified before a new dairy can be added to the reorder workflow.",
    source: "Dairy Onboarding SOP.pdf",
    badge: "PDF"
  },
  {
    title: "Seasonal demand row",
    chars: "1,250 characters",
    body: "Q4 velocity table: pistachio +18%, vanilla +6%, rocky road -11%; retire flavors below 40 scoops weekly.",
    source: "Sales Velocity Export.csv",
    badge: "CSV"
  }
]

const BADGE_TONES = ["bg-destructive", "bg-[color:var(--chart-2)]", "bg-primary"]

const ContextCardsMessage = UiSchema.TaggedEnum({
  ChipsShown: {}
})

const ShowChips = behavior("ContextCardsChips", {}, ({ send }) => {
  const t = setTimeout(() => send(ContextCardsMessage.ChipsShown() as never), 700)
  return () => clearTimeout(t)
})

const ChunkSchema = Schema.Struct({
  title: Schema.String,
  chars: Schema.String,
  body: Schema.String,
  source: Schema.String,
  badge: Schema.String
})

export const ContextCardsComponent = Html.component({
  name: "ContextCards",
  props: Schema.Struct({
    label: Schema.String,
    count: Schema.Number,
    chunks: Schema.Array(ChunkSchema),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ chipsShown: Schema.Boolean }),
  message: ContextCardsMessage
}).make({
  init: () => ({ chipsShown: false }),
  update: {
    ChipsShown: ($) => $.evolve({ chipsShown: true })
  },
  view: (h, model) => {
    const { label, count, chunks, className } = h.props
    const chipsShown = model.chipsShown
    return h.div
      .attr("class", cn("flex w-full max-w-[23.75rem] flex-col gap-2", className))
      .onMount(ShowChips({}))
      .children(
        h.div
          .attr("class", "flex items-center gap-2 px-0.5")
          .style({ animation: "bui-fade-in 400ms ease-out both" })
          .children(
            h.span.attr("class", "text-[0.8125rem] font-semibold text-foreground").children(label),
            h.span
              .attr(
                "class",
                "inline-flex h-5 items-center rounded-md border border-border bg-muted px-1.5 text-[0.7188rem] font-medium text-foreground/70 tabular-nums"
              )
              .children(String(count))
          ),
        chunks.map((chunk, i) =>
          h.div
            .key(chunk.title)
            .attr("class", "overflow-hidden rounded-xl border border-border bg-card shadow-sm")
            .style({ animation: `bui-fade-up 400ms cubic-bezier(0.23,1,0.32,1) ${i * 100}ms both` })
            .children(
              h.div.attr("class", "flex items-center gap-2.5 border-b border-border px-3 py-2").children(
                h.span.attr("class", "flex min-w-0 items-center gap-1.5 text-[0.8125rem] font-medium text-foreground").children(
                  rawSvg(
                    h,
                    {
                      width: "11",
                      height: "11",
                      viewBox: "0 0 24 24",
                      fill: "none",
                      stroke: "currentColor",
                      "stroke-width": "2.5",
                      "stroke-linecap": "round",
                      "aria-hidden": "true"
                    },
                    shape(h, "path", { d: "M4 6h16M4 12h16M4 18h10" })
                  ),
                  h.span.attr("class", "truncate").children(chunk.title)
                ),
                h.span.attr("class", "ml-auto shrink-0 text-[0.75rem] text-muted-foreground tabular-nums").children(chunk.chars)
              ),
              h.p.attr("class", "px-3 pt-2 pb-1 text-[0.7813rem] leading-relaxed text-foreground/70").children(chunk.body),
              h.div.attr("class", "px-3 pb-3").children(
                h.span
                  .attr(
                    "class",
                    "inline-flex h-6 items-center gap-1.5 rounded-full border border-border bg-muted px-2 text-[0.75rem] font-medium text-foreground/70 transition-[opacity,transform,background-color] duration-slow hover:bg-accent"
                  )
                  .style({
                    opacity: chipsShown ? "1" : "0",
                    transform: chipsShown ? "scale(1)" : "scale(0.95)",
                    transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
                    transitionDelay: `${i * 80}ms`
                  })
                  .children(
                    h.span
                      .attr(
                        "class",
                        cn(
                          "flex size-3.5 items-center justify-center rounded-[0.25rem] text-[0.4375rem] font-bold text-background",
                          BADGE_TONES[i % BADGE_TONES.length]
                        )
                      )
                      .children(chunk.badge),
                    chunk.source,
                    rawSvg(
                      h,
                      {
                        width: "9",
                        height: "9",
                        viewBox: "0 0 24 24",
                        fill: "none",
                        stroke: "currentColor",
                        "stroke-width": "2.5",
                        "stroke-linecap": "round",
                        "stroke-linejoin": "round",
                        "aria-hidden": "true"
                      },
                      shape(h, "path", { d: "M7 17L17 7M7 7h10v10" })
                    )
                  )
              )
            )
        )
      )
  }
})

export interface ContextCardsOptions {
  readonly key?: string | undefined
  readonly label?: string | undefined
  readonly count?: number | undefined
  readonly chunks?: ReadonlyArray<ContextChunk> | undefined
  readonly className?: string | undefined
}

/** Retrieved chunks with their sources: cards enter, then the source chips pop in. */
const ContextCards = <M>(h: Html.H<M>, options: ContextCardsOptions = {}) =>
  ContextCardsComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      label: options.label ?? "All chunks",
      count: options.count ?? 32,
      chunks: options.chunks ?? DEFAULT_CHUNKS,
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

// Standalone card kept for the showcase bundle contract.
export interface ContextCardOptions {
  readonly title: string
  readonly chars?: number | undefined
  readonly source?: { readonly kind: string; readonly name: string } | undefined
  /** The body text (the original's children). */
  readonly body?: string | undefined
  readonly className?: string | undefined
}

/** A single chunk card. */
const ContextCard = <M>(h: Html.H<M>, options: ContextCardOptions) => {
  const { title, chars, source, body, className } = options
  return h.div
    .attr("class", cn("overflow-hidden rounded-xl border border-border bg-card shadow-sm", className))
    .children(
      h.div.attr("class", "flex items-center gap-2.5 border-b border-border px-3 py-2").children(
        h.span.attr("class", "min-w-0 truncate text-[0.8125rem] font-medium text-foreground").children(title),
        chars === undefined
          ? null
          : h.span
            .attr("class", "ml-auto shrink-0 text-[0.75rem] text-muted-foreground tabular-nums")
            .children(`${chars.toLocaleString()} characters`)
      ),
      body === undefined || body === ""
        ? null
        : h.p.attr("class", "px-3 pt-2 pb-1 text-[0.7813rem] leading-relaxed text-foreground/70").children(body),
      source === undefined
        ? null
        : h.div.attr("class", "px-3 pb-3").children(
          h.span
            .attr(
              "class",
              "inline-flex h-6 items-center gap-1.5 rounded-full border border-border bg-muted px-2 text-[0.75rem] font-medium text-foreground/70"
            )
            .children(
              h.span
                .attr(
                  "class",
                  "flex size-3.5 items-center justify-center rounded-[0.25rem] bg-primary text-[0.4375rem] font-bold text-primary-foreground"
                )
                .children(source.kind),
              source.name
            )
        )
    )
}

export { ContextCards, ContextCard }
