import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, rawSvg, shape } from "./_ai-shared.ts"
import styles from "./aicss-code-block.module.css"

// Ported from https://www.aicss.dev/components/code-block
//
// The original writes to the clipboard in the click handler, shows "Copied"
// at once and sets a timer for 1200 ms (one timer per click, none cancelled).
// One mount on the button does the same: it listens for the click, writes the
// clipboard and sends `Copied`, then `CopyReset` 1200 ms after each click.

const CodeBlockMessage = UiSchema.TaggedEnum({
  Copied: {},
  CopyReset: {}
})

const Copier = behavior(
  "AiCssCodeBlockCopy",
  { code: Schema.String },
  ({ node, args, send }) => {
    let code = args.code
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const onClick = () => {
      try {
        void navigator.clipboard.writeText(code).catch(() => undefined)
      } catch {
        // No clipboard: the original would throw here; nothing to write.
      }
      send(CodeBlockMessage.Copied() as never)
      const timer = setTimeout(() => {
        timers.delete(timer)
        send(CodeBlockMessage.CopyReset() as never)
      }, 1200)
      timers.add(timer)
    }
    node.addEventListener("click", onClick)
    const cleanup = () => {
      node.removeEventListener("click", onClick)
      timers.forEach(clearTimeout)
    }
    return Object.assign(cleanup, {
      update: (next: { readonly code: string }) => {
        code = next.code
      }
    })
  },
  { restart: "update" }
)

export const AiCssCodeBlockComponent = Html.component({
  name: "AiCssCodeBlock",
  props: Schema.Struct({ lang: Schema.String, code: Schema.String }),
  model: Schema.Struct({ copied: Schema.Boolean }),
  message: CodeBlockMessage
}).make({
  init: () => ({ copied: false }),
  update: {
    Copied: ($) => $.evolve({ copied: true }),
    CopyReset: ($) => $.evolve({ copied: false })
  },
  view: (h, model) => {
    const { lang, code } = h.props
    const copied = model.copied
    const lines = code.split("\n")
    return h.div.attr("class", styles.cb).children(
      h.div.attr("class", styles.cbHead).children(
        h.span.attr("class", styles.cbFile).children(
          rawSvg(
            h,
            { class: styles.cbIcon!, viewBox: "0 0 24 24", width: "15", height: "15", "aria-hidden": "true" },
            shape(h, "path", {
              d: "m8 6-6 6 6 6M16 6l6 6-6 6",
              fill: "none",
              stroke: "currentColor",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round"
            })
          ),
          h.span.attr("class", styles.cbLang).children(lang)
        ),
        h.button
          .attr("class", styles.cbCopy)
          .attr("aria-label", copied ? "Copied" : "Copy code")
          .onMount(Copier({ code }))
          .children(
            copied
              ? rawSvg(
                h,
                {
                  viewBox: "0 0 24 24",
                  width: "13",
                  height: "13",
                  fill: "none",
                  stroke: "currentColor",
                  "stroke-width": "2",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round",
                  "aria-hidden": "true"
                },
                shape(h, "path", { d: "m4.5 12.75 6 6 9-13.5" })
              )
              : rawSvg(
                h,
                {
                  viewBox: "0 0 24 24",
                  width: "13",
                  height: "13",
                  fill: "none",
                  stroke: "currentColor",
                  "stroke-width": "1.7",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round",
                  "aria-hidden": "true"
                },
                shape(h, "rect", { x: "9", y: "9", width: "11", height: "11", rx: "2.5" }),
                shape(h, "path", { d: "M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2" })
              ),
            h.span.children(copied ? "Copied" : "Copy")
          )
      ),
      h.div.attr("class", styles.cbBody).children(
        lines.map((line, i) =>
          h.div.key(String(i)).attr("class", styles.cbRow).children(
            h.span.attr("class", styles.cbLn).children(String(i + 1)),
            h.code.attr("class", styles.cbCode).children(line || " ")
          )
        )
      )
    )
  }
})

export interface AiCssCodeBlockOptions {
  readonly lang: string
  readonly code: string
  readonly key?: string | undefined
}

const AiCssCodeBlock = <M>(h: Html.H<M>, options: AiCssCodeBlockOptions) =>
  AiCssCodeBlockComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { lang: options.lang, code: options.code }
  })

export { AiCssCodeBlock, AiCssCodeBlock as CodeBlock }
