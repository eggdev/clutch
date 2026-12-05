// Shared by the chat, model and memory blocks (ai-chat, ai-composer, ai-answer,
// model-picker, model-arena, prompt-studio, document-extract, agent-memory,
// ai-side-panel): the sample models, a small rich-text model for canned replies
// that streams unit by unit, source cards and the stacked source mark, the
// "Thought for" disclosure, reply actions, a word diff, and a few icons.
//
// There is no model behind any of it. A reply is canned data; the block that
// shows it runs the token stream from `_ai-kit` (an Effect Stream spaced by a
// Schedule) and passes the number of units that have arrived to `renderBlocks`.
import type { Html } from "effect/ui/html"
import DatabaseNode from "lucide/dist/esm/icons/database.js"
import GlobeNode from "lucide/dist/esm/icons/globe.js"
import LightbulbNode from "lucide/dist/esm/icons/lightbulb.js"
import MicNode from "lucide/dist/esm/icons/mic.js"
import ScaleNode from "lucide/dist/esm/icons/scale.js"
import Trash2Node from "lucide/dist/esm/icons/trash-2.js"

import { ArrowUp, ChevronDown, define, Icon, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CopyButton } from "./_devtools"
import { Caret, PlayIcon, StopGlyph } from "./_ai-kit"

export const LightbulbIcon = define("lightbulb", LightbulbNode)
export const DatabaseIcon = define("database", DatabaseNode)
export const GlobeIcon = define("globe", GlobeNode)
export const MicIcon = define("mic", MicNode)
export const ScaleIcon = define("scale", ScaleNode)
export const Trash2Icon = define("trash-2", Trash2Node)
export { PlayIcon }

// ----- Models ------------------------------------------------------------------------

export type EffortId = "low" | "medium" | "high"

export const EFFORTS: ReadonlyArray<{ readonly id: EffortId; readonly label: string; readonly note: string }> = [
  { id: "low", label: "Low", note: "Fastest" },
  { id: "medium", label: "Medium", note: "Balanced" },
  { id: "high", label: "High", note: "Thorough" }
]

export const effortOf = (id: string) => EFFORTS.find((e) => e.id === id) ?? EFFORTS[1]!

export interface Model {
  readonly id: string
  readonly name: string
  readonly maker: string
  readonly blurb: string
  /** Tailwind classes for its dot, a data color with no token. */
  readonly dot: string
  /** Context window in thousands of tokens. */
  readonly context: number
  /** Sample prices in dollars per million tokens. Not quotes. */
  readonly input: number
  readonly output: number
}

export const MODELS: ReadonlyArray<Model> = [
  { id: "juniper-3", name: "Juniper 3", maker: "Kestrel", blurb: "Careful with long clinic records and policy questions.", dot: "bg-blue-400", context: 400, input: 3, output: 15 },
  { id: "larch-flash", name: "Larch Flash", maker: "Brightwater", blurb: "Fast replies for front desk questions.", dot: "bg-green-400", context: 200, input: 0.4, output: 1.6 },
  { id: "moss-2", name: "Moss 2", maker: "Tamarind", blurb: "Strong at tables, sums and booking data.", dot: "bg-orange-400", context: 256, input: 2, output: 10 },
  { id: "juniper-3-mini", name: "Juniper 3 Mini", maker: "Kestrel", blurb: "A lighter Juniper for short drafts.", dot: "bg-violet-300", context: 128, input: 0.8, output: 3.2 },
  { id: "larch-pro", name: "Larch Pro", maker: "Brightwater", blurb: "Writes warm patient letters.", dot: "bg-pink-400", context: 300, input: 2.5, output: 12 },
  { id: "moss-2-lite", name: "Moss 2 Lite", maker: "Tamarind", blurb: "Cheap batch work, such as tagging notes.", dot: "bg-amber-300", context: 64, input: 0.15, output: 0.6 }
]

export const modelOf = (id: string): Model => MODELS.find((m) => m.id === id) ?? MODELS[0]!

/** `$3.00` */
export const dollars = (n: number) => `$${n.toFixed(2)}`

// ----- Rich replies -----------------------------------------------------------------

/** A piece of running text: plain words, a citation number, or inline code. */
export type Run = string | { readonly cite: number } | { readonly code: string }

export type Block =
  | { readonly kind: "p"; readonly runs: ReadonlyArray<Run> }
  | { readonly kind: "h"; readonly text: string }
  | { readonly kind: "ol"; readonly items: ReadonlyArray<ReadonlyArray<Run>> }
  | { readonly kind: "table"; readonly head: ReadonlyArray<string>; readonly rows: ReadonlyArray<ReadonlyArray<string>> }
  | { readonly kind: "code"; readonly label: string; readonly lines: ReadonlyArray<string> }

/** The words of a string, each with the space around it. */
export const words = (text: string): ReadonlyArray<string> => text.match(/\s*\S+\s*/g) ?? []

const runUnits = (runs: ReadonlyArray<Run>): number =>
  runs.reduce((sum, run) => sum + (typeof run === "string" ? words(run).length : 1), 0)

/** How many units a block streams as: a word, a citation, a table row or a code line each. */
export const blockUnits = (block: Block): number => {
  switch (block.kind) {
    case "p":
      return runUnits(block.runs)
    case "h":
      return 1
    case "ol":
      return block.items.reduce((sum, item) => sum + runUnits(item), 0)
    case "table":
      return 1 + block.rows.length
    case "code":
      return block.lines.length
  }
}

export const totalUnits = (blocks: ReadonlyArray<Block>): number => blocks.reduce((sum, b) => sum + blockUnits(b), 0)

/** The blocks as plain text, for Copy. */
export const plainText = (blocks: ReadonlyArray<Block>): string => {
  const runText = (runs: ReadonlyArray<Run>) =>
    runs.map((r) => (typeof r === "string" ? r : "cite" in r ? "" : r.code)).join(" ").replace(/\s+([.,:;])/g, "$1").replace(/\s+/g, " ").trim()
  return blocks
    .map((b) => {
      switch (b.kind) {
        case "p":
          return runText(b.runs)
        case "h":
          return b.text
        case "ol":
          return b.items.map((item, i) => `${i + 1}. ${runText(item)}`).join("\n")
        case "table":
          return [b.head.join(" | "), ...b.rows.map((r) => r.join(" | "))].join("\n")
        case "code":
          return b.lines.join("\n")
      }
    })
    .join("\n\n")
}

export interface Source {
  readonly n: number
  /** The line over the title: a site, or a place in the workspace. */
  readonly where: string
  readonly title: string
  readonly note: string
  /** A letter for the stacked mark. */
  readonly initial: string
  /** Tailwind classes for the number tile (chat) and its dot. */
  readonly tile: string
  readonly dot: string
  /** Filled stack disc. */
  readonly disc: string
}

export interface RenderOptions<M> {
  /** Unique across the page: keys the nodes and the copy buttons. */
  readonly key: string
  /** Units that have arrived. */
  readonly count: number
  /** A blinking caret after the last arrived unit. */
  readonly caret?: boolean | undefined
  /** A citation was pressed. */
  readonly onCite?: ((n: number) => M) | undefined
  readonly sources?: ReadonlyArray<Source> | undefined
  /** `chat` is 14px; `article` is 15px with looser rows. */
  readonly size?: "chat" | "article" | undefined
}

const SUP =
  "mx-1 inline-flex min-w-[1ch] translate-y-[-0.45em] cursor-pointer items-center rounded px-0.5 align-baseline font-mono text-[10px] leading-none text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

const renderRuns = <M>(h: Html.H<M>, runs: ReadonlyArray<Run>, n: number, o: RenderOptions<M>, keyBase: string) => {
  const out: Array<unknown> = []
  let used = 0
  let text = ""
  const flush = () => {
    if (text !== "") {
      out.push(text)
      text = ""
    }
  }
  for (let i = 0; i < runs.length && used < n; i++) {
    const run = runs[i]!
    if (typeof run === "string") {
      for (const word of words(run)) {
        if (used >= n) break
        text += word
        used++
      }
    } else {
      flush()
      used++
      if ("cite" in run) {
        const source = o.sources?.find((s) => s.n === run.cite)
        const label = source === undefined ? `Source ${run.cite}` : `Source ${run.cite}: ${source.title}`
        const node = h.button
          .key(`${keyBase}-c${i}`)
          .attr("type", "button")
          .attr("aria-label", label)
          .attr("class", SUP)
        out.push(o.onCite === undefined ? node.children(String(run.cite)) : node.on("click", o.onCite(run.cite)).children(String(run.cite)))
      } else {
        out.push(h.code.key(`${keyBase}-k${i}`).attr("class", "rounded bg-secondary px-1 py-0.5 font-mono text-[12px] text-foreground").children(run.code))
      }
    }
  }
  flush()
  return out
}

/**
 * The blocks as far as `count` units have arrived. A paragraph or list shows its
 * first words, a table its header and first rows, a code block its first lines.
 */
export const renderBlocks = <M>(h: Html.H<M>, blocks: ReadonlyArray<Block>, o: RenderOptions<M>): ReadonlyArray<unknown> => {
  const article = o.size === "article"
  const textClass = article ? "text-[15px] leading-6" : "text-sm leading-[1.65]"
  let before = 0
  const out: Array<unknown> = []
  const total = totalUnits(blocks)
  blocks.forEach((block, bi) => {
    const size = blockUnits(block)
    const n = Math.max(0, Math.min(size, o.count - before))
    before += size
    if (n === 0) return
    const key = `${o.key}-b${bi}`
    const last = o.count < total && before >= o.count
    const caret = o.caret === true && last ? [Caret(h)] : []
    switch (block.kind) {
      case "p":
        out.push(h.p.key(key).attr("class", textClass).children(...([...renderRuns(h, block.runs, n, o, key), ...caret] as Array<any>)))
        break
      case "h":
        out.push(h.h3.key(key).attr("class", cn("font-semibold text-foreground", article ? "pt-1 text-[13px]" : "text-sm")).children(block.text, ...caret))
        break
      case "ol": {
        let used = 0
        const items: Array<unknown> = []
        block.items.forEach((item, ii) => {
          const units = runUnits(item)
          const shown = Math.max(0, Math.min(units, n - used))
          used += units
          if (shown === 0) return
          const lastItem = last && n - (used - units) <= units
          items.push(
            h.li
              .key(`${key}-i${ii}`)
              .attr("class", cn("pl-1.5 marker:text-muted-foreground", textClass))
              .children(...([...renderRuns(h, item, shown, o, `${key}-i${ii}`), ...(o.caret === true && lastItem && o.count < total ? [Caret(h)] : [])] as Array<any>))
          )
        })
        out.push(h.ol.key(key).attr("class", cn("ml-5 list-decimal", article ? "flex flex-col gap-1.5" : "flex flex-col gap-1")).children(...(items as Array<any>)))
        break
      }
      case "table":
        out.push(
          h.div
            .key(key)
            .attr("class", "overflow-hidden rounded-xl border border-border")
            .children(
              h.table
                .attr("class", "w-full text-left text-sm")
                .children(
                  h.thead.children(
                    h.tr.attr("class", "border-b border-border").children(
                      ...block.head.map((cell, ci) => h.th.key(`${key}-h${ci}`).attr("class", "px-3 py-2.5 text-xs font-normal text-muted-foreground").children(cell))
                    )
                  ),
                  h.tbody.children(
                    ...block.rows.slice(0, Math.max(0, n - 1)).map((row, ri) =>
                      h.tr
                        .key(`${key}-r${ri}`)
                        .attr("class", "border-b border-border last:border-0")
                        .children(...row.map((cell, ci) => h.td.key(`${key}-r${ri}c${ci}`).attr("class", "px-3 py-2.5").children(cell)))
                    )
                  )
                )
            )
        )
        break
      case "code": {
        const shownLines = block.lines.slice(0, n)
        out.push(
          h.div
            .key(key)
            .attr("class", "overflow-hidden rounded-xl border border-border bg-card/40")
            .children(
              h.div
                .attr("class", "flex items-center justify-between border-b border-border px-3 py-1.5")
                .children(
                  h.span.attr("class", "text-xs text-muted-foreground").children(block.label),
                  CopyButton(h, {
                    key: `${key}-copy`,
                    value: block.lines.join("\n"),
                    label: `Copy ${block.label.toLowerCase()}`,
                    labelled: true,
                    className: "h-8 rounded-full border border-border px-4 text-sm font-medium text-foreground"
                  })
                ),
              h.pre
                .attr("class", "overflow-x-auto px-3 py-3 font-mono text-xs leading-5 text-foreground")
                .children(h.code.children(shownLines.join("\n")), ...(o.caret === true && last ? [Caret(h)] : []))
            )
        )
        break
      }
    }
  })
  return out
}

// ----- Sources -----------------------------------------------------------------------

/** Overlapped tinted discs, one letter each, as in the answer's source stack. */
export const SourceStack = <M>(h: Html.H<M>, sources: ReadonlyArray<Source>, size: "sm" | "xs" = "sm") =>
  h.span
    .attr("aria-hidden", "true")
    .attr("class", "inline-flex items-center")
    .children(
      ...sources.map((s, i) =>
        h.span
          .key(`stack-${s.n}`)
          .attr(
            "class",
            cn(
              "inline-flex items-center justify-center rounded-full font-semibold ring-2 ring-card",
              size === "sm" ? "size-[18px] text-[9px]" : "size-3.5 text-[0px]",
              i > 0 && (size === "sm" ? "-ml-1" : "-ml-1"),
              s.disc
            )
          )
          .children(s.initial)
      )
    )

export interface SourceStripOptions<M> {
  readonly key: string
  /** The bold word before the stack in the chat strip, such as "Read clinic records". */
  readonly label?: string | undefined
  readonly sources: ReadonlyArray<Source>
  readonly open: boolean
  readonly onToggle: M
  /** The card that is lit, from a citation press; 0 for none. */
  readonly lit: number
  readonly variant: "chat" | "answer"
  /** Run while streaming: the strip shows "Reading" instead of a count. */
  readonly pending?: boolean | undefined
}

/** The "n sources" toggle and the cards it opens. */
export const SourceStrip = <M>(h: Html.H<M>, o: SourceStripOptions<M>) => {
  const id = `${o.key}-cards`
  const chat = o.variant === "chat"
  const cards = h.div
    .key(`${o.key}-panel`)
    .attr("id", id)
    .attr("class", cn("grid gap-2", chat ? "grid-cols-2" : "grid-cols-3"))
    .children(
      ...o.sources.map((s) =>
        h.article
          .key(`${o.key}-card-${s.n}`)
          .attr("id", `${o.key}-source-${s.n}`)
          .attr(
            "class",
            cn(
              "flex min-w-0 gap-2 rounded-xl border bg-card/40 px-3 py-2.5 transition-colors",
              chat ? "items-center" : "flex-col",
              o.lit === s.n ? "border-primary bg-primary/10" : "border-border"
            )
          )
          .children(
            chat
              ? h.span
                  .attr("aria-hidden", "true")
                  .attr("class", cn("inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold", s.tile))
                  .children(String(s.n))
              : h.span
                  .attr("class", "flex items-center gap-1.5 text-xs text-muted-foreground")
                  .children(h.span.attr("aria-hidden", "true").attr("class", cn("size-1.5 rounded-full", s.dot)), `${s.n}. ${s.where}`),
            chat
              ? h.span.attr("class", "flex min-w-0 flex-col").children(
                  h.span.attr("class", "truncate text-[13px] font-medium text-foreground").children(s.title),
                  h.span.attr("class", "truncate text-xs text-muted-foreground").children(s.where)
                )
              : h.span.attr("class", "flex flex-col gap-1").children(
                  h.span.attr("class", "text-[13px] font-medium leading-snug text-foreground").children(s.title),
                  h.span.attr("class", "text-xs leading-snug text-muted-foreground").children(s.note)
                )
          )
      )
    )
  return h.div
    .key(o.key)
    .attr("class", "flex flex-col gap-2")
    .children(
      h.button
        .key(`${o.key}-toggle`)
        .attr("type", "button")
        .attr("aria-expanded", o.open ? "true" : "false")
        .attr("aria-controls", id)
        .attr(
          "class",
          cn(
            "inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-sm outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring",
            o.open && "bg-secondary"
          )
        )
        .on("click", o.onToggle)
        .children(
          chat && o.label !== undefined
            ? [Icon(h, DatabaseIcon, { className: "size-3.5 text-success" }), h.span.attr("class", "font-semibold text-foreground").children(o.label)]
            : "",
          SourceStack(h, o.sources),
          h.span.attr("class", cn(chat ? "text-muted-foreground" : "font-semibold text-foreground")).children(o.pending === true ? "Reading sources" : `${o.sources.length} sources`),
          Icon(h, ChevronDown, { className: cn("size-3.5 text-muted-foreground transition-transform", o.open && "rotate-180") })
        ),
      o.open ? cards : ""
    )
}

// ----- Thought disclosure -------------------------------------------------------------

export interface ThoughtOptions<M> {
  readonly key: string
  /** "Thought for 4 s", "Thinking" while it runs. */
  readonly label: string
  readonly open: boolean
  readonly onToggle: M
  readonly text: string
  readonly pending?: boolean | undefined
}

export const Thought = <M>(h: Html.H<M>, o: ThoughtOptions<M>) => {
  const id = `${o.key}-text`
  return h.div
    .key(o.key)
    .attr("class", "flex flex-col gap-1")
    .children(
      o.pending === true
        ? h.div
            .attr("class", "flex items-center gap-1.5 text-sm text-muted-foreground")
            .attr("role", "status")
            .children(Icon(h, LightbulbIcon, { className: "size-3.5 animate-pulse" }), o.label)
        : h.button
            .attr("type", "button")
            .attr("aria-expanded", o.open ? "true" : "false")
            .attr("aria-controls", id)
            .attr(
              "class",
              cn(
                "-ml-2 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring",
                o.open ? "text-foreground" : "text-muted-foreground"
              )
            )
            .on("click", o.onToggle)
            .children(
              Icon(h, LightbulbIcon, { className: "size-3.5" }),
              o.label,
              Icon(h, ChevronDown, { className: cn("size-3 transition-transform", o.open ? "" : "-rotate-90") })
            ),
      o.open && o.pending !== true
        ? h.p.attr("id", id).attr("class", "ml-0.5 border-l-2 border-border pl-3 text-[13px] leading-5 text-muted-foreground").children(o.text)
        : ""
    )
}

// ----- Small controls ---------------------------------------------------------------------

/** The sparkle disc beside an assistant message. */
export const AssistantDisc = <M>(h: Html.H<M>, icon: ReturnType<typeof define>) =>
  h.span
    .attr("aria-hidden", "true")
    .attr("class", "mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-success/15 text-success")
    .children(Icon(h, icon, { className: "size-3.5" }))

export interface IconActionOptions<M> {
  readonly key: string
  readonly label: string
  readonly icon: ReturnType<typeof define>
  readonly onPress: M
  readonly pressed?: boolean | undefined
  readonly disabled?: boolean | undefined
}

/** A 24px icon button under a reply. */
export const IconAction = <M>(h: Html.H<M>, o: IconActionOptions<M>) =>
  h.button
    .key(o.key)
    .attr("type", "button")
    .attr("aria-label", o.label)
    .attr("title", o.label)
    .attr("aria-pressed", o.pressed === undefined ? undefined : o.pressed ? "true" : "false")
    .attr("disabled", o.disabled === true ? "" : undefined)
    .attr(
      "class",
      cn(
        "inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
        o.pressed === true && "text-foreground"
      )
    )
    .on("click", o.onPress)
    .children(Icon(h, o.icon, { className: "size-3.5" }))

export interface SendButtonOptions<M> {
  readonly key: string
  /** "Send" or "Send follow-up". */
  readonly label: string
  readonly busy: boolean
  readonly disabled: boolean
  readonly onSend: M
  readonly onStop: M
}

/** The arrow that sends, which becomes the stop square while a reply streams. */
export const SendButton = <M>(h: Html.H<M>, o: SendButtonOptions<M>) =>
  o.busy
    ? h.button
        .key(`${o.key}-stop`)
        .attr("type", "button")
        .attr("aria-label", "Stop the reply")
        .attr("title", "Stop (Escape)")
        .attr("class", "inline-flex size-8 cursor-pointer items-center justify-center rounded-md bg-secondary text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring")
        .on("click", o.onStop)
        .children(StopGlyph(h, "size-2.5"))
    : h.button
        .key(`${o.key}-send`)
        .attr("type", "submit")
        .attr("aria-label", o.label)
        .attr("disabled", o.disabled ? "" : undefined)
        .attr(
          "class",
          "inline-flex size-8 cursor-pointer items-center justify-center rounded-md bg-primary text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-primary/35 disabled:text-primary-foreground/60"
        )
        .on("click", o.onSend)
        .children(Icon(h, ArrowUp, { className: "size-4" }))

/** A bordered pill that shows a model: a colored dot, its name and an effort. */
export const ModelTriggerLabel = <M>(h: Html.H<M>, model: Model, effort?: string) => [
  h.span.attr("aria-hidden", "true").attr("class", cn("size-2 shrink-0 rounded-full", model.dot)),
  h.span.attr("class", "font-semibold text-foreground").children(model.name),
  effort === undefined ? "" : h.span.attr("class", "font-semibold text-muted-foreground").children(effort),
  Icon(h, ChevronDown, { className: "size-3.5 text-muted-foreground" })
]

export const PlusIcon = Plus

// ----- Word diff -------------------------------------------------------------------------

export interface DiffPart {
  readonly kind: "same" | "del" | "add"
  readonly text: string
}

/** A word diff of `before` against `after`: the longest common words stay, the rest are removed and added. */
export const wordDiff = (before: string, after: string): ReadonlyArray<DiffPart> => {
  const a = words(before)
  const b = words(after)
  const norm = (s: string) => s.trim()
  const n = a.length
  const m = b.length
  const table: Array<Array<number>> = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i]![j] = norm(a[i]!) === norm(b[j]!) ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!)
    }
  }
  const parts: Array<DiffPart> = []
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = parts[parts.length - 1]
    if (last !== undefined && last.kind === kind) parts[parts.length - 1] = { kind, text: last.text + text }
    else parts.push({ kind, text })
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (norm(a[i]!) === norm(b[j]!)) {
      push("same", b[j]!)
      i++
      j++
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) {
      push("del", a[i]!)
      i++
    } else {
      push("add", b[j]!)
      j++
    }
  }
  while (i < n) push("del", a[i++]!)
  while (j < m) push("add", b[j++]!)
  return parts
}

/** The diff as inline text: removed words struck through in red, added words in green. */
export const DiffText = <M>(h: Html.H<M>, parts: ReadonlyArray<DiffPart>, key: string) =>
  parts.map((part, i) =>
    part.kind === "same"
      ? h.span.key(`${key}-${i}`).children(part.text)
      : part.kind === "del"
      ? h.del
          .key(`${key}-${i}`)
          .attr("class", "rounded-[3px] bg-red-500/20 px-0.5 text-red-300 decoration-red-300/70")
          .children(part.text)
      : h.ins.key(`${key}-${i}`).attr("class", "rounded-[3px] bg-emerald-500/20 px-0.5 text-emerald-300 no-underline").children(part.text)
  )

// ----- Misc -----------------------------------------------------------------------------

/** The clipped, rounded surface every block here sits in. */
export const SURFACE = "w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm"

/** The dark text field of the chat and composer boxes. */
export const FIELD =
  "min-h-0 w-full resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-[15px] leading-6 text-foreground shadow-none placeholder:text-muted-foreground"

export const formatBytes = (n: number): string =>
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB` : `${(n / (1024 * 1024)).toFixed(1)} MB`
