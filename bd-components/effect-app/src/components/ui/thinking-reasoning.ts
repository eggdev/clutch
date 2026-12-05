import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { reactTask } from "@/lib/react-task"
import { behavior, rawSvg, shape } from "./_ai-shared.ts"
import styles from "./thinking-reasoning.module.css"

// Ported from https://www.aicss.dev/components/thinking-reasoning
//
// Reasoning that streams in while the model thinks: one sentence at a time
// behind a soft fade, then folded into a "Thought for Ns" summary the person
// can open again. Timing is the original's: sentence i appears after the
// cumulative DELAYS[0..i], the summary 360 ms after the last one. A mount on
// the root starts those timers when the component mounts (or, under
// `prefers-reduced-motion`, finishes at once).

const SENTENCES = [
  "Reading the request and the current selection, then locating the jwt.verify call inside the auth middleware.",
  "The verify call sets no algorithms allowlist, so a token signed with 'none' or a weak cipher could be accepted.",
  "Tracing where the signing secret is loaded from and confirming it is never logged or sent back to the client.",
  "Planning to pin the algorithm to HS256 and to validate the issuer and audience claims on every incoming request.",
  "Scanning the existing tests around the middleware so the fix stays covered and nothing downstream regresses.",
  "Drafting the patch with a focused regression test that rejects tampered, expired, and unsigned tokens."
]

// Per-sentence reveal cadence (ms). Sums to ~5s of "thinking".
const DELAYS = [700, 900, 800, 850, 800, 900]
const THINK_MS = DELAYS.reduce((a, b) => a + b, 0)
const ELAPSED_S = Math.max(1, Math.round(THINK_MS / 1000))
const COLLAPSE_BEAT = 360

// Geometry, in step with the CSS.
const SENT_H = 40 // 2 lines x 20px
const GAP = 4
const MAX_H = 180 // viewport grows with content up to this, then scrolls
const FADE = 16 // top/bottom fade once the viewport is capped

const ReasoningMessage = UiSchema.TaggedEnum({
  Revealed: { count: Schema.Number },
  Finished: {},
  Toggled: {},
  Scrolled: { top: Schema.Boolean, bottom: Schema.Boolean }
})

const Clock = behavior("ThinkingReasoningClock", {}, ({ send }) => {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    send(ReasoningMessage.Revealed({ count: SENTENCES.length }) as never)
    send(ReasoningMessage.Finished() as never)
    return
  }
  const timers: Array<ReturnType<typeof setTimeout>> = []
  const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms))
  let t = 0
  DELAYS.forEach((d, i) => {
    t += d
    at(t, () => send(ReasoningMessage.Revealed({ count: i + 1 }) as never))
  })
  at(THINK_MS + COLLAPSE_BEAT, () => send(ReasoningMessage.Finished() as never))
  return () => timers.forEach(clearTimeout)
})

// The viewport's scroll position: it reports the soft fades while the person
// scrolls the unfolded reasoning, and goes back to the top each time it opens.
const Viewport = behavior(
  "ThinkingReasoningViewport",
  { scrollable: Schema.Boolean, open: Schema.Boolean },
  ({ node, args, send }) => {
    let scrollable = args.scrollable
    let open = args.open
    const onScroll = () => {
      if (!scrollable) return
      const message = ReasoningMessage.Scrolled({
        top: node.scrollTop > 1,
        bottom: node.scrollTop + node.clientHeight < node.scrollHeight - 1
      })
      // `setFade` in the original's scroll handler: rendered a task later.
      reactTask(() => send(message as never))
    }
    node.addEventListener("scroll", onScroll)
    return Object.assign(() => node.removeEventListener("scroll", onScroll), {
      update: (next: { readonly scrollable: boolean; readonly open: boolean }) => {
        if (next.open && !open) node.scrollTop = 0
        scrollable = next.scrollable
        open = next.open
      }
    })
  },
  { restart: "update" }
)

export const ThinkingReasoningComponent = Html.component({
  name: "ThinkingReasoning",
  props: Schema.Struct({}),
  model: Schema.Struct({
    done: Schema.Boolean,
    revealed: Schema.Number,
    open: Schema.Boolean,
    fadeTop: Schema.Boolean,
    fadeBottom: Schema.Boolean
  }),
  message: ReasoningMessage
}).make({
  init: () => ({ done: false, revealed: 0, open: false, fadeTop: false, fadeBottom: true }),
  update: {
    Revealed: ($, { count }) => $.evolve({ revealed: count }),
    Finished: ($) => $.evolve({ done: true }),
    Toggled: ($) => {
      if (!$.model.done) return $.model
      const next = !$.model.open
      return next ? $.evolve({ open: true, fadeTop: false, fadeBottom: true }) : $.evolve({ open: false })
    },
    Scrolled: ($, { top, bottom }) => $.evolve({ fadeTop: top, fadeBottom: bottom })
  },
  view: (h, model) => {
    const { done, revealed, open } = model
    const expanded = done ? open : true
    const count = done ? SENTENCES.length : revealed
    const contentH = count > 0 ? count * SENT_H + (count - 1) * GAP : 0
    const capped = contentH > MAX_H
    const viewH = capped ? MAX_H : contentH
    const scrollable = done && open
    const translate = scrollable ? 0 : capped ? MAX_H - FADE - contentH : 0

    const showTop = scrollable ? model.fadeTop : capped
    const showBottom = scrollable ? model.fadeBottom : capped
    const mask = capped
      ? `linear-gradient(to bottom, transparent 0, oklch(0 0 0) ${showTop ? FADE : 0}px, oklch(0 0 0) calc(100% - ${showBottom ? FADE : 0}px), transparent 100%)`
      : "none"

    const header = h.button
      .attr("type", "button")
      .attr("class", styles.trHeader + (done ? " " + styles.isClickable : ""))
      .attr("aria-expanded", expanded ? "true" : "false")
      .attr("aria-label", "Toggle thought")
    return h.div
      .attr("class", styles.tr)
      .onMount(Clock({}))
      .children(
        (done ? header.on("click", ReasoningMessage.Toggled()) : header).children(
          done
            ? h.span
              .key("label-done")
              .attr("class", styles.trLabel)
              .children(h.span.attr("class", styles.trVerb).children("Thought"), ` for ${ELAPSED_S}s`)
            : h.span.key("label-thinking").attr("class", styles.trLabel + " " + styles.trShimmer).children("Thinking…"),
          done
            ? rawSvg(
              h,
              { class: styles.trChevron!, viewBox: "0 0 24 24", width: "12", height: "12", "aria-hidden": "true" },
              shape(h, "path", {
                d: "m4.5 15.75 7.5-7.5 7.5 7.5",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "1.8",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
              })
            ).key("chevron")
            : null
        ),
        h.div
          .attr("class", styles.trCollapsible + (expanded ? "" : " " + styles.isCollapsed))
          .children(
            h.div.attr("class", styles.trInner).children(
              h.div
                .attr("class", styles.trViewport + (scrollable ? " " + styles.isScroll : ""))
                .style({ height: `${viewH}px`, maskImage: mask })
                .onMount(Viewport({ scrollable, open }))
                .children(
                  h.div
                    .attr("class", styles.trStream)
                    .style({ transform: `translateY(${translate}px)` })
                    .children(
                      SENTENCES.slice(0, count).map((line, i) =>
                        h.p.key(String(i)).attr("class", styles.trSentence).children(line)
                      )
                    )
                )
            )
          )
      )
  }
})

export interface ThinkingReasoningOptions {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
}

const ThinkingReasoning = <M>(h: Html.H<M>, options: ThinkingReasoningOptions = {}) =>
  ThinkingReasoningComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {}
  })

export { ThinkingReasoning }
