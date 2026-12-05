import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_IN, FADE_UP, installCss, POP_IN, rawSvg, shape } from "./_ai-shared.ts"

// StreamingText: words resolve in as the answer streams, inline citations
// appear in context, then actions, a sources drawer, and follow-up prompts
// become usable.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// Usage:
//   StreamingText(h, { key: "answer" })
//   StreamingText(h, { key: "answer", text: "Custom answer text.", followUps: ["Ask more"] })
//
// The stream loops as the original does: one word every WORD_MS from mount, the
// finished answer holds for HOLD_MS, then it starts again. A mount on the root
// keeps that clock.

installCss("bui-streaming-text-keyframes", [FADE_IN, FADE_UP, POP_IN].join("\n"))

const WORD_MS = 80
const HOLD_MS = 3400

export interface StreamingSource {
  readonly name: string
  readonly host: string
  readonly href?: string | undefined
}

const DEFAULT_TEXT =
  "Pistachio is your fastest-growing flavor: sales are up 23% this month and margins beat vanilla by 8 points. Stone-fruit flavors are trending in the same range."

const DEFAULT_FOLLOW_UPS = ["Which flavors sell best in winter", "Compare gelato and soft serve margins"]

const DEFAULT_SOURCES: ReadonlyArray<StreamingSource> = [
  { name: "Scoop Data", host: "scoopdata.io" },
  { name: "Trends Index", host: "trends.google.com" },
  { name: "Market Basket", host: "marketbasket.io" }
]

const SourceMark = <M>(h: Html.H<M>, name: string, className?: string) =>
  h.span
    .attr("aria-hidden", "true")
    .attr(
      "class",
      cn("flex items-center justify-center rounded-[0.25rem] bg-primary text-[0.4375rem] font-bold text-primary-foreground", className)
    )
    .children(name.charAt(0))

/** The inside of an action icon, one per button. */
const actionIcon = <M>(h: Html.H<M>, i: number) => {
  switch (i) {
    case 0:
      return shape(
        h,
        "g",
        {},
        shape(h, "rect", { x: "9", y: "9", width: "12", height: "12", rx: "2.5" }),
        shape(h, "path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" })
      )
    case 1:
      return shape(h, "path", { d: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" })
    case 2:
      return shape(h, "path", {
        d: "M7 10v12M15 5.88L14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88z"
      })
    default:
      return shape(h, "path", {
        d: "M17 14V2M9 18.12L10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88z"
      })
  }
}

const StreamingTextMessage = UiSchema.TaggedEnum({
  Counted: { count: Schema.Number },
  SourcesToggled: {},
  FollowedUp: { item: Schema.String }
})

const StreamingTextEvents = UiSchema.TaggedEnum({ FollowUp: { item: Schema.String } })

// The word counter: one more every WORD_MS, back to 0 after HOLD_MS once every
// token is in. A change of `total` restarts the wait at the current count, as
// the original's effect does.
const Clock = behavior(
  "StreamingTextClock",
  { total: Schema.Number },
  ({ args, send }) => {
    let total = args.total
    let count = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      const done = count >= total
      timer = setTimeout(
        () => {
          count = count >= total ? 0 : count + 1
          send(StreamingTextMessage.Counted({ count }) as never)
          schedule()
        },
        done ? HOLD_MS : WORD_MS
      )
    }
    schedule()
    return Object.assign(
      () => {
        if (timer !== undefined) clearTimeout(timer)
      },
      {
        update: (next: { readonly total: number }) => {
          if (next.total === total) return
          if (timer !== undefined) clearTimeout(timer)
          total = next.total
          schedule()
        }
      }
    )
  },
  { restart: "update" }
)

export const StreamingTextComponent = Html.component({
  name: "StreamingText",
  props: Schema.Struct({
    text: Schema.String,
    sources: Schema.Any,
    totalSources: Schema.Number,
    followUps: Schema.Any,
    citeAfterWord: Schema.Number,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ count: Schema.Number, sourcesOpen: Schema.Boolean }),
  message: StreamingTextMessage,
  events: StreamingTextEvents
}).make({
  init: () => ({ count: 0, sourcesOpen: false }),
  update: {
    Counted: ($, { count }) => $.evolve({ count }),
    SourcesToggled: ($) => $.evolve({ sourcesOpen: !$.model.sourcesOpen }),
    FollowedUp: ($, { item }) => $.emit(StreamingTextEvents.FollowUp({ item }))
  },
  view: (h, model) => {
    const { text, totalSources, citeAfterWord, className } = h.props
    const sources = h.props.sources as ReadonlyArray<StreamingSource>
    const followUps = h.props.followUps as ReadonlyArray<string>
    const { count, sourcesOpen } = model

    const tokens = text.split(" ").map((word) => ({ text: word, cite: false }))
    if (citeAfterWord > 0 && citeAfterWord <= tokens.length) {
      tokens.splice(citeAfterWord, 0, { text: "", cite: true })
    }
    const done = count >= tokens.length
    const primarySource = sources[0]

    return h.div
      .attr("class", cn("min-h-[13rem] w-full max-w-[23.75rem]", className))
      .onMount(Clock({ total: tokens.length }))
      .children(
        h.p.attr("class", "text-[0.8125rem] leading-relaxed text-foreground").children(
          tokens.slice(0, count).map((token, i) =>
            token.cite && primarySource
              ? h.a
                .key(String(i))
                .attr("href", primarySource.href ?? `https://${primarySource.host}`)
                .attr("target", "_blank")
                .attr("rel", "noreferrer")
                .attr(
                  "class",
                  "mr-1 inline-flex h-[1.125rem] translate-y-[-0.0625rem] items-center gap-1 rounded-[0.3125rem] border border-border bg-muted pr-1.5 pl-[0.1875rem] align-middle font-mono text-[0.6563rem] text-foreground/70 transition-colors duration-fast hover:bg-accent hover:text-foreground"
                )
                .style({ animation: "bui-pop-in 250ms cubic-bezier(0.23,1,0.32,1) both" })
                .children(SourceMark(h, primarySource.name, "size-3"), h.span.children(primarySource.host))
              : h.span
                .key(String(i))
                .attr("class", "inline")
                .style({ animation: "bui-fade-in 250ms ease-out both" })
                .children(token.text, " ")
          ),
          !done
            ? h.span
              .key("cursor")
              .attr("aria-hidden", "true")
              .attr("class", "ml-0.5 inline-block h-3 w-0.5 translate-y-0.5 rounded-full bg-foreground")
              .style({ animation: "bui-fade-in 150ms ease-out both" })
            : null
        ),
        // action icons row
        h.div
          .attr("class", "mt-2 flex items-center gap-0.5 transition-opacity duration-slow")
          .style({ opacity: done ? "1" : "0", pointerEvents: done ? "auto" : "none" })
          .children(
            [0, 1, 2, 3].map((i) =>
              h.button
                .key(`action-${i}`)
                .attr("type", "button")
                .attr("aria-label", "Action")
                .attr(
                  "class",
                  "flex size-6 items-center justify-center rounded-[0.375rem] text-muted-foreground transition-colors duration-fast hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )
                .children(
                  rawSvg(
                    h,
                    {
                      width: "15",
                      height: "15",
                      viewBox: "0 0 24 24",
                      fill: "none",
                      stroke: "currentColor",
                      "stroke-width": "1.8",
                      "stroke-linecap": "round",
                      "stroke-linejoin": "round",
                      "aria-hidden": "true"
                    },
                    actionIcon(h, i)
                  )
                )
            ),
            h.button
              .key("sources")
              .attr("type", "button")
              .attr("aria-expanded", sourcesOpen ? "true" : "false")
              .on("click", StreamingTextMessage.SourcesToggled())
              .attr(
                "class",
                "ml-1.5 flex items-center gap-1.5 rounded-[0.375rem] px-1 py-0.5 text-left transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )
              .children(
                h.span.attr("class", "flex -space-x-1").children(
                  sources.map((source) =>
                    SourceMark(h, source.name, "size-3.5 rounded-full shadow-[0_0_0_0.0938rem_var(--background)]").key(source.host)
                  )
                ),
                h.span.attr("class", "text-[0.75rem] text-foreground/70").children(`${totalSources} sources`)
              )
          ),
        // sources drawer
        h.div
          .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
          .style({
            gridTemplateRows: done && sourcesOpen ? "1fr" : "0fr",
            opacity: done && sourcesOpen ? "1" : "0",
            transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)"
          })
          .children(
            h.div.attr("class", "overflow-hidden").children(
              h.div.attr("class", "mt-1.5 flex flex-col rounded-md border border-border bg-muted p-1").children(
                sources.map((source) =>
                  h.a
                    .key(source.host)
                    .attr("href", source.href ?? `https://${source.host}`)
                    .attr("target", "_blank")
                    .attr("rel", "noreferrer")
                    .attr(
                      "class",
                      "flex items-center gap-2 rounded-[0.375rem] px-1.5 py-1 text-[0.75rem] text-foreground/70 transition-colors duration-fast hover:bg-accent hover:text-foreground"
                    )
                    .children(
                      SourceMark(h, source.name, "size-4 text-[0.5rem]"),
                      h.span.children(source.name),
                      h.span.attr("class", "ml-auto font-mono text-[0.6563rem] text-muted-foreground").children(source.host)
                    )
                )
              )
            )
          ),
        // follow-ups
        h.div
          .attr("class", "mt-2.5 transition-opacity duration-slow")
          .style({ opacity: done ? "1" : "0", pointerEvents: done ? "auto" : "none" })
          .children(
            h.p.attr("class", "text-[0.75rem] font-medium text-foreground/70").children("Follow-ups"),
            h.div.attr("class", "mt-0.5 flex flex-col").children(
              followUps.map((item, i) =>
                h.button
                  .key(item)
                  .attr("type", "button")
                  .on("click", StreamingTextMessage.FollowedUp({ item }))
                  .attr(
                    "class",
                    "-mx-1.5 flex items-center gap-2 border-b border-border px-1.5 py-1.5 text-left text-[0.7813rem] text-foreground transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  )
                  .style(
                    done
                      ? { animation: `bui-fade-up 350ms cubic-bezier(0.23,1,0.32,1) ${i * 90}ms both` }
                      : { opacity: "0" }
                  )
                  .children(
                    rawSvg(
                      h,
                      {
                        width: "11",
                        height: "11",
                        viewBox: "0 0 24 24",
                        fill: "none",
                        stroke: "currentColor",
                        "stroke-width": "2",
                        "stroke-linecap": "round",
                        "stroke-linejoin": "round",
                        class: "shrink-0 text-muted-foreground",
                        "aria-hidden": "true"
                      },
                      shape(h, "path", { d: "M9 10l-5 5 5 5" }),
                      shape(h, "path", { d: "M20 4v7a4 4 0 0 1-4 4H4" })
                    ),
                    item
                  )
              )
            )
          )
      )
  }
})

export interface StreamingTextOptions<M> {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
  readonly text?: string | undefined
  readonly sources?: ReadonlyArray<StreamingSource> | undefined
  /** Total source count shown next to the avatar stack. */
  readonly totalSources?: number | undefined
  readonly followUps?: ReadonlyArray<string> | undefined
  /** Word index after which the inline citation chip appears. */
  readonly citeAfterWord?: number | undefined
  readonly className?: string | undefined
  readonly onFollowUp?: ((item: string) => M | undefined) | undefined
}

const StreamingText = <M>(h: Html.H<M>, options: StreamingTextOptions<M> = {}) =>
  StreamingTextComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text ?? DEFAULT_TEXT,
      sources: options.sources ?? DEFAULT_SOURCES,
      totalSources: options.totalSources ?? 10,
      followUps: options.followUps ?? DEFAULT_FOLLOW_UPS,
      citeAfterWord: options.citeAfterWord ?? 19,
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { FollowUp: ({ item }) => options.onFollowUp?.(item) }
  })

// Standalone parts kept for the showcase bundle contract.
const StreamingSources = <M>(
  h: Html.H<M>,
  options: {
    readonly sources: ReadonlyArray<StreamingSource>
    readonly totalCount?: number | undefined
    readonly className?: string | undefined
  }
) => {
  const { sources, className } = options
  const count = options.totalCount ?? sources.length
  return h.div.attr("class", cn("flex flex-col gap-1.5", className)).children(
    h.span.attr("class", "text-xs text-muted-foreground").children(`${count} ${count === 1 ? "source" : "sources"}`),
    h.div.attr("class", "flex flex-wrap gap-1.5").children(
      sources.map((source) =>
        h.a
          .key(source.host)
          .attr("href", source.href ?? `https://${source.host}`)
          .attr("target", "_blank")
          .attr("rel", "noreferrer")
          .attr(
            "class",
            "inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground transition-colors hover:bg-accent"
          )
          .children(
            SourceMark(h, source.name, "size-3.5 text-[0.5rem]"),
            h.span.attr("class", "font-medium").children(source.name),
            h.span.attr("class", "text-muted-foreground").children(source.host)
          )
      )
    )
  )
}

const StreamingFollowUps = <M>(
  h: Html.H<M>,
  options: {
    readonly items: ReadonlyArray<string>
    readonly onSelect?: ((item: string) => M | undefined) | undefined
    readonly className?: string | undefined
  }
) =>
  h.div.attr("class", cn("flex flex-col gap-1.5", options.className)).children(
    h.span.attr("class", "text-xs text-muted-foreground").children("Follow-ups"),
    h.div.attr("class", "flex flex-wrap gap-1.5").children(
      options.items.map((item) => {
        const button = h.button
          .key(item)
          .attr("type", "button")
          .attr(
            "class",
            "rounded-full border border-border bg-card px-2.5 py-1 text-xs text-foreground transition-colors hover:bg-accent"
          )
        const message = options.onSelect?.(item)
        return (message === undefined ? button : button.on("click", message)).children(item)
      })
    )
  )

export { StreamingText, StreamingSources, StreamingFollowUps }
