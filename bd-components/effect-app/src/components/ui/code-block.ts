import { Effect, Option, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Code Block: syntax-highlighted code display with a copy button.
//
// The original awaits `navigator.clipboard.writeText` and then shows
// "Copied!" for two seconds. Here one mount on the button does both: each
// click (`request` counts them) starts a copy, and a successful copy shows
// "Copied!" and then resets it after two seconds. A new copy restarts the
// two seconds. An element takes one mount, so the reset lives in the same stream.

const CodeBlockMessage = UiSchema.TaggedEnum({
  CopyRequested: {},
  Copied: {},
  CopyReset: {}
})

const copyText = (code: string) =>
  Effect.tryPromise(() => navigator.clipboard.writeText(code)).pipe(
    Effect.as(true),
    Effect.catch(() => Effect.succeed(false))
  )

const copiedFor = (ms: number) =>
  Stream.make(CodeBlockMessage.Copied()).pipe(
    Stream.concat(Stream.fromEffect(Effect.sleep(ms)).pipe(Stream.as(CodeBlockMessage.CopyReset())))
  )

// The first value a reader gets is the latest one, which is the click it
// was mounted for: skip it so each later change is one new copy. A failed
// copy sends nothing, as the original does not change its label then.
const Copier = Mount.makeStream(
  "CodeBlockCopy",
  { args: { code: Schema.String, request: Schema.Number } },
  (_node: unknown, _args, changes) =>
    changes.pipe(
      Stream.drop(1),
      Stream.mapEffect(({ code }) => copyText(code)),
      Stream.switchMap((ok) => (ok ? copiedFor(2000) : Stream.empty))
    )
)

export const CodeBlockComponent = Html.component({
  name: "CodeBlock",
  props: Schema.Struct({
    code: Schema.String,
    language: Schema.optional(Schema.String),
    showLineNumbers: Schema.Boolean,
    filename: Schema.optional(Schema.String),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ copied: Schema.Boolean, request: Schema.Number }),
  message: CodeBlockMessage
}).make({
  init: () => ({ copied: false, request: 0 }),
  update: {
    CopyRequested: ($) => $.evolve({ request: $.model.request + 1 }),
    Copied: ($) => $.evolve({ copied: true }),
    CopyReset: ($) => $.evolve({ copied: false })
  },
  view: (h, model) => {
    const { code, language, showLineNumbers, filename, className } = h.props
    const lines = code.split("\n")
    const button = h.button
      .attr("type", "button")
      .attr(
        "class",
        "absolute right-2 top-2 rounded-lg border border-border bg-background px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
      )
      .onMount(Copier({ code, request: model.request }).pipe(Mount.map((message) => message)))
      .on("click", CodeBlockMessage.CopyRequested())
      .children(model.copied ? "Copied!" : "Copy")
    return h.div
      .attr("class", cn("relative rounded-[0.75rem] bg-foreground/[0.04] ring-1 ring-border overflow-hidden", className))
      .children(
        filename === undefined
          ? null
          : h.div.attr("class", "flex items-center justify-between border-b border-border px-4 py-2").children(
              h.span.attr("class", "text-xs font-medium text-muted-foreground").children(filename),
              language === undefined ? null : h.span.attr("class", "text-xs text-muted-foreground").children(language)
            ),
        h.div.attr("class", "relative").children(
          h.pre.attr("class", "overflow-x-auto p-4 text-sm text-foreground").children(
            h.code.children(
              showLineNumbers
                ? lines.map((line, i) =>
                    h.span.key(String(i)).attr("class", "flex").children(
                      h.span
                        .attr("class", "mr-4 w-6 shrink-0 select-none text-right text-muted-foreground/50")
                        .children(`${i + 1}`),
                      h.span.children(line)
                    )
                  )
                : code
            )
          ),
          button
        )
      )
  }
})

export interface CodeBlockOptions {
  readonly code: string
  readonly language?: string | undefined
  readonly showLineNumbers?: boolean | undefined
  readonly filename?: string | undefined
  readonly className?: string | undefined
  readonly key?: string | undefined
}

const CodeBlock = <M>(h: Html.H<M>, options: CodeBlockOptions) =>
  CodeBlockComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      code: options.code,
      showLineNumbers: options.showLineNumbers ?? false,
      ...(options.language === undefined ? {} : { language: options.language }),
      ...(options.filename === undefined ? {} : { filename: options.filename }),
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

export { CodeBlock }
