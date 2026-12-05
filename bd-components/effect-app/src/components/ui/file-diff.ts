import type { Html } from "effect/ui/html"

import { rawSvg, shape } from "./_ai-shared.ts"
import styles from "./file-diff.module.css"

export type DiffRow = {
  readonly old: number | null
  readonly cur: number | null
  readonly type: "ctx" | "del" | "add"
  readonly text: string
}

const ROWS: ReadonlyArray<DiffRow> = [
  { old: 12, cur: 12, type: "ctx", text: "export function getToken() {" },
  { old: 13, cur: null, type: "del", text: "  return localStorage.token;" },
  { old: null, cur: 13, type: "add", text: '  const t = cookies.get("session");' },
  { old: null, cur: 14, type: "add", text: '  if (!t) throw new Error("no session");' },
  { old: null, cur: 15, type: "add", text: "  return t;" },
  { old: 14, cur: 16, type: "ctx", text: "}" }
]

export interface FileDiffOptions {
  readonly file?: string | undefined
  readonly rows?: ReadonlyArray<DiffRow> | undefined
}

/** A unified diff of one file: a header with the +/- counts, then a row per line. */
const FileDiff = <M>(h: Html.H<M>, options: FileDiffOptions = {}) => {
  const file = options.file ?? "src/auth.ts"
  const rows = options.rows ?? ROWS
  const added = rows.filter((r) => r.type === "add").length
  const removed = rows.filter((r) => r.type === "del").length
  return h.div.attr("class", styles.diff).children(
    h.div.attr("class", styles.diffHead).children(
      h.span.attr("class", styles.diffFileWrap).children(
        rawSvg(
          h,
          { class: styles.diffIcon!, viewBox: "0 0 24 24", width: "15", height: "15", "aria-hidden": "true" },
          shape(h, "path", {
            d: "M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "1.8",
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          })
        ),
        h.span.attr("class", styles.diffFile).children(file)
      ),
      h.span.attr("class", styles.diffStat).children(
        h.span.attr("class", styles.add).children(`+${added}`),
        h.span.attr("class", styles.del).children(`-${removed}`)
      )
    ),
    h.div.attr("class", styles.diffBody).children(
      rows.map((r, i) =>
        h.div.key(String(i)).attr("class", `${styles.diffRow} ${styles[r.type]}`).children(
          h.span.attr("class", `${styles.ln} ${styles.old}`).children(r.old === null ? "" : String(r.old)),
          h.span.attr("class", `${styles.ln} ${styles.new}`).children(r.cur === null ? "" : String(r.cur)),
          h.span.attr("class", styles.sign).children(r.type === "add" ? "+" : r.type === "del" ? "-" : ""),
          h.code.children(r.text)
        )
      )
    )
  )
}

export { FileDiff }
