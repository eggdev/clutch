import type { Html } from "effect/ui/html"

import { rawSvg, shape } from "./_ai-shared.ts"
import styles from "./inline-citations.module.css"

export type CiteRef = { readonly n: number; readonly label: string; readonly host: string; readonly url: string }

const TEXT =
  "Transformers scale well with data and compute[1], though attention is quadratic in sequence length[2]."
const REFS: ReadonlyArray<CiteRef> = [
  { n: 1, label: "Attention Is All You Need", host: "arxiv.org", url: "https://arxiv.org/abs/1706.03762" },
  { n: 2, label: "Efficient Transformers: A Survey", host: "arxiv.org", url: "https://arxiv.org/abs/2009.06732" }
]

const CiteArrow = <M>(h: Html.H<M>) =>
  rawSvg(
    h,
    {
      width: "10",
      height: "10",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    },
    shape(h, "path", { d: "M4.5 10.5 12 3m0 0 7.5 7.5M12 3v18" })
  )

export interface InlineCitationsOptions {
  readonly text?: string | undefined
  readonly refs?: ReadonlyArray<CiteRef> | undefined
}

/**
 * Text whose `[n]` markers become small numbered chips that link to the
 * source and show the reference name in a tooltip on hover (CSS), with the
 * references listed below.
 */
const InlineCitations = <M>(h: Html.H<M>, options: InlineCitationsOptions = {}) => {
  const text = options.text ?? TEXT
  const refs = options.refs ?? REFS
  const parts = text.split(/(\[\d+\])/g)
  return h.div.attr("class", styles.citeProse).children(
    h.p.children(
      parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/)
        if (!m) return h.span.key(String(i)).children(part)
        const r = refs.find((x) => x.n === Number(m[1]))
        return r
          ? h.span.key(String(i)).attr("class", styles.citeTip).children(
            h.a
              .attr("class", styles.citeMark)
              .attr("href", r.url)
              .attr("target", "_blank")
              .attr("rel", "noreferrer")
              .children(String(r.n)),
            h.span.attr("class", styles.citeTipBox).attr("role", "tooltip").children(r.label)
          )
          : h.span.key(String(i)).attr("class", styles.citeMark).children(m[1]!)
      })
    ),
    h.div.attr("class", styles.citeFooter).children(
      refs.map((r) =>
        h.a
          .key(String(r.n))
          .attr("class", styles.citeRef)
          .attr("href", r.url)
          .attr("target", "_blank")
          .attr("rel", "noreferrer")
          .children(
            h.span.attr("class", styles.citeMark).children(String(r.n)),
            h.span.attr("class", styles.citeRefLabel).children(r.label),
            h.span.attr("class", styles.citeSep).children("·"),
            h.span.attr("class", styles.citeRefHost).children(r.host),
            h.span.attr("class", styles.citeArrow).attr("aria-hidden", "true").children(CiteArrow(h))
          )
      )
    )
  )
}

export { InlineCitations }
