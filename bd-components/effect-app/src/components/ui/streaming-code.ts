import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_UP, installCss, rawSvg, shape } from "./_ai-shared.ts"

// StreamingCode: agent-written code streams line by line with token-level
// syntax color, line numbers, and a live copy action.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// Usage:
//   StreamingCode(h, { key: "code" })
//   StreamingCode(h, { key: "code", filename: "app.ts", language: "TypeScript", lines: [...], raw: "..." })
//
// The stream loops as the original does: 400 ms after mount the first line
// appears, each next one 240 ms later, the finished block holds for 3200 ms,
// then it starts again. A mount on the root keeps that clock.

installCss("bui-streaming-code-keyframes", FADE_UP)

const LINE_MS = 240
const HOLD_MS = 3200

export type CodeToken = { readonly t: string; readonly c?: "kw" | "str" | "num" | "fn" | "dim" | undefined }

const DEFAULT_LINES: ReadonlyArray<ReadonlyArray<CodeToken>> = [
  [{ t: "export async function ", c: "kw" }, { t: "churnBatch", c: "fn" }, { t: "() {", c: "dim" }],
  [
    { t: "  const ", c: "kw" },
    { t: "flavor = " },
    { t: "await ", c: "kw" },
    { t: "getFlavor", c: "fn" },
    { t: "(", c: "dim" },
    { t: "\"pistachio\"", c: "str" },
    { t: ");", c: "dim" }
  ],
  [
    { t: "  const ", c: "kw" },
    { t: "base = " },
    { t: "await ", c: "kw" },
    { t: "dairy." },
    { t: "fetch", c: "fn" },
    { t: "({ flavor });", c: "dim" }
  ],
  [
    { t: "  await ", c: "kw" },
    { t: "freezer." },
    { t: "store", c: "fn" },
    { t: "(base, { temp: ", c: "dim" },
    { t: "\"-14C\"", c: "str" },
    { t: " });", c: "dim" }
  ],
  [{ t: "  return ", c: "kw" }, { t: "base.gallons;" }],
  [{ t: "}", c: "dim" }]
]

const DEFAULT_RAW = `export async function churnBatch() {
  const flavor = await getFlavor("pistachio");
  const base = await dairy.fetch({ flavor });
  await freezer.store(base, { temp: "-14C" });
  return base.gallons;
}`

const COLORS: Record<string, string> = {
  kw: "var(--primary)",
  str: "var(--chart-2)",
  num: "var(--chart-4)",
  fn: "var(--foreground)",
  dim: "var(--muted-foreground)"
}

const StreamingCodeMessage = UiSchema.TaggedEnum({
  Counted: { count: Schema.Number },
  CopyPressed: {},
  CopySucceeded: {},
  CopyFailed: {},
  CopyReset: {}
})

/** `navigator.clipboard.writeText`: success is `CopySucceeded`, a rejection is `CopyFailed`. */
const WriteClipboard = Command.make(
  "StreamingCodeWriteClipboard",
  { args: { value: Schema.String } },
  ({ value }) =>
    Effect.tryPromise({ try: () => navigator.clipboard.writeText(value), catch: (cause) => cause }).pipe(
      Effect.match({ onSuccess: () => StreamingCodeMessage.CopySucceeded(), onFailure: () => StreamingCodeMessage.CopyFailed() })
    )
)

/** `setTimeout(() => setCopied(false), 1500)`. */
const ResetAfter = Command.make(
  "StreamingCodeResetAfter",
  { args: { ms: Schema.Number } },
  ({ ms }) => Effect.sleep(ms).pipe(Effect.as(StreamingCodeMessage.CopyReset()))
)

// The line counter: 0 -> 1 after 400 ms, one more every LINE_MS, back to 0 after
// HOLD_MS once every line is in. A change of `total` restarts the wait at the
// current count, as the original's effect does.
const Clock = behavior(
  "StreamingCodeClock",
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
          send(StreamingCodeMessage.Counted({ count }) as never)
          schedule()
        },
        count === 0 ? 400 : done ? HOLD_MS : LINE_MS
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

export const StreamingCodeComponent = Html.component({
  name: "StreamingCode",
  props: Schema.Struct({
    filename: Schema.String,
    language: Schema.String,
    lines: Schema.Any,
    raw: Schema.String,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ count: Schema.Number, copied: Schema.Boolean }),
  message: StreamingCodeMessage
}).make({
  init: () => ({ count: 0, copied: false }),
  update: {
    Counted: ($, { count }) => $.evolve({ count }),
    CopyPressed: ($) => $.run(WriteClipboard.make({ value: $.props.raw })),
    // Every successful copy starts its own timer, as the original's `setTimeout` does.
    CopySucceeded: ($) => $.evolve({ copied: true }).run(ResetAfter.make({ ms: 1500 })),
    CopyFailed: ($) => $.model,
    CopyReset: ($) => $.evolve({ copied: false })
  },
  view: (h, model) => {
    const { filename, language, className } = h.props
    const tokenLines = h.props.lines as ReadonlyArray<ReadonlyArray<CodeToken>>
    const { count, copied } = model
    const done = count >= tokenLines.length

    return h.div
      .attr("class", cn("w-full max-w-[23.75rem] overflow-hidden rounded-xl border border-border bg-card shadow-sm", className))
      .onMount(Clock({ total: tokenLines.length }))
      .children(
        // header
        h.div.attr("class", "flex items-center justify-between border-b border-border px-3 py-2").children(
          h.span.attr("class", "flex items-baseline gap-2").children(
            h.span.attr("class", "font-mono text-[0.75rem] font-medium text-foreground").children(filename),
            h.span.attr("class", "text-[0.7188rem] text-muted-foreground").children(language)
          ),
          h.button
            .attr("aria-label", "Copy code")
            .attr("type", "button")
            .on("click", StreamingCodeMessage.CopyPressed())
            .attr(
              "class",
              cn(
                "flex h-6 items-center gap-1 rounded-[0.375rem] px-1.5 text-[0.7188rem] font-medium transition-colors duration-fast hover:bg-accent",
                copied ? "text-[color:var(--chart-2)]" : "text-muted-foreground hover:text-foreground"
              )
            )
            .children(
              copied
                ? rawSvg(
                  h,
                  {
                    width: "10",
                    height: "10",
                    viewBox: "0 0 24 24",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "3",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round",
                    "aria-hidden": "true"
                  },
                  shape(h, "path", { d: "M20 6L9 17l-5-5" })
                ).key("check")
                : rawSvg(
                  h,
                  {
                    width: "10",
                    height: "10",
                    viewBox: "0 0 24 24",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "2",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round",
                    "aria-hidden": "true"
                  },
                  shape(h, "rect", { x: "9", y: "9", width: "12", height: "12", rx: "2.5" }),
                  shape(h, "path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" })
                ).key("copy"),
              copied ? "Copied" : "Copy"
            )
        ),
        // code
        h.pre.attr("class", "min-h-[8.5625rem] bg-muted/40 px-3 py-2.5 font-mono text-[0.7188rem] leading-[1.7]").children(
          tokenLines.slice(0, count).map((line, i) =>
            h.div
              .key(String(i))
              .attr("class", "flex")
              .style({ animation: "bui-fade-up 250ms cubic-bezier(0.23,1,0.32,1) both" })
              .children(
                h.span
                  .attr("class", "w-5 shrink-0 text-right text-[0.6563rem] leading-[1.86] text-muted-foreground/60 select-none")
                  .children(String(i + 1)),
                h.span.attr("class", "pl-2.5 whitespace-pre").children(
                  line.map((tok, j) =>
                    h.span.key(String(j)).style({ color: tok.c ? COLORS[tok.c]! : "var(--foreground)" }).children(tok.t)
                  ),
                  i === count - 1 && !done
                    ? h.span
                      .key("cursor")
                      .attr("class", "ml-0.5 inline-block h-3 w-[0.1875rem] translate-y-0.5 rounded-full bg-primary")
                    : null
                )
              )
          )
        )
      )
  }
})

export interface StreamingCodeOptions {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
  readonly filename?: string | undefined
  readonly language?: string | undefined
  readonly lines?: ReadonlyArray<ReadonlyArray<CodeToken>> | undefined
  /** Plain-text form used by the copy button. */
  readonly raw?: string | undefined
  /** Alternative to lines/raw: plain code split on newlines, no token colors. */
  readonly code?: string | undefined
  readonly className?: string | undefined
}

const StreamingCode = <M>(h: Html.H<M>, options: StreamingCodeOptions = {}) => {
  const { lines, raw, code } = options
  const tokenLines: ReadonlyArray<ReadonlyArray<CodeToken>> = lines
    ? lines
    : code
    ? code.split("\n").map((text) => [{ t: text || " " }])
    : DEFAULT_LINES
  return StreamingCodeComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      filename: options.filename ?? "churn.ts",
      language: options.language ?? "TypeScript",
      lines: tokenLines,
      raw: raw ?? code ?? DEFAULT_RAW,
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })
}

export { StreamingCode }
