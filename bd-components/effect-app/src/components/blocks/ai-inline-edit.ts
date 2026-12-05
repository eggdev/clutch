// Inline rewrite: select sentences in a document, ask for a rewrite, and
// accept or reject each streamed change. The rewrites are canned sample text
// (three styles for each sentence), streamed word by word from an Effect
// Stream (see _ai-kit). Stop or Escape interrupts the stream.
//
// Keyboard: the document is one tab stop. Arrow keys move between sentences,
// Shift with an arrow extends the selection, Ctrl K (or Cmd K) asks for a
// rewrite and Escape closes the prompt or stops a rewrite.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Check, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { Caret, Icon, makeStreamer, plural, Redo2Icon, SparkleMark, SparklesIcon, StopGlyph, tokenize, Undo2Icon } from "./_ai-kit"
import { FocusMover } from "./_planner"
import { Avatar } from "./_support"

// ----- Sample document and rewrites --------------------------------------------------

type Paras = ReadonlyArray<ReadonlyArray<string>>
const Paras = Schema.Array(Schema.Array(Schema.String))

const START: Paras = [
  [
    "Patients who cancel less than 24 hours before their visit will be charged a fee of $40.",
    "This fee is non-negotiable and applies in all circumstances whatsoever.",
    "Staff should inform the patient of the charge at the time of the cancellation."
  ],
  [
    "If a patient fails to attend without notice, the full cost of the visit will be billed.",
    "Repeated non-attendance may result in the patient being removed from the clinic's list.",
    "Exceptions can be made by the practice manager in cases of illness or emergency."
  ]
]

interface Style {
  readonly name: string
  readonly hint: string
}
const STYLES: ReadonlyArray<Style> = [
  { name: "Make it friendlier", hint: "Warmer words, same rules" },
  { name: "Make it shorter", hint: "Cut what a patient can skip" },
  { name: "Make it clearer", hint: "Plain words, one idea a sentence" }
]

/** The rewrite of each starting sentence in each style (friendlier, shorter, clearer). */
const REWRITES: ReadonlyArray<readonly [string, string, string]> = [
  [
    "If you cancel less than 24 hours before your visit, we charge a $40 fee.",
    "Cancelling under 24 hours before a visit costs $40.",
    "A patient who cancels less than 24 hours before a visit pays a $40 fee."
  ],
  [
    "This helps us offer the slot to another patient.",
    "The fee always applies.",
    "The fee applies every time, except in the cases below."
  ],
  [
    "Please let the patient know about the charge when they cancel.",
    "Staff mention the fee when you cancel.",
    "Staff tell the patient about the fee during the cancellation."
  ],
  [
    "If a patient misses a visit without telling us, we bill the full visit.",
    "A missed visit with no notice is billed in full.",
    "If a patient does not come and has not told us, we bill the whole visit."
  ],
  [
    "If this keeps happening, we may need to take the patient off our list.",
    "Repeated no-shows can mean removal from the list.",
    "A patient who often misses visits may be removed from the clinic's list."
  ],
  [
    "The practice manager can make an exception for illness or an emergency.",
    "The practice manager can make exceptions for illness or emergency.",
    "The practice manager may waive the fee for illness or an emergency."
  ]
]

/** A sentence's sample rewrite; sentences the user typed get a plain echo. */
const rewriteOf = (original: string, style: number): string => {
  const known = START.flat().indexOf(original)
  if (known >= 0) return REWRITES[known]![style]!
  const body = original.replace(/[.!?]+$/, "")
  return style === 1 ? `${body}.` : style === 2 ? `Please note: ${body.charAt(0).toLowerCase()}${body.slice(1)}.` : `We would like you to know that ${body.charAt(0).toLowerCase()}${body.slice(1)}.`
}

const flat = (paras: Paras): ReadonlyArray<string> => paras.flat()
const WORD_MS = 38

// ----- Component ---------------------------------------------------------------------------

const Review = Schema.Struct({
  /** Flat sentence indexes being rewritten. */
  indices: Schema.Array(Schema.Number),
  style: Schema.Number,
  /** "" while undecided, then "a" (accepted) or "r" (rejected). */
  decided: Schema.Array(Schema.String),
  /** The new text of each, from the sentences as they were asked. */
  texts: Schema.Array(Schema.String),
  streaming: Schema.Boolean,
  tick: Schema.Number
})
type Review = typeof Review.Type

const Message = UiSchema.TaggedEnum({
  Select: { index: Schema.Number, extend: Schema.Boolean },
  Move: { delta: Schema.Number, extend: Schema.Boolean },
  Opened: {},
  Closed: {},
  Typed: { value: Schema.String },
  Chose: { style: Schema.Number },
  Submitted: {},
  Tick: { n: Schema.Number },
  Stopped: {},
  Accepted: { at: Schema.Number },
  Rejected: { at: Schema.Number },
  AcceptedAll: {},
  Discarded: {},
  Undone: {},
  Redone: {},
  Dismissed: {},
  DraftTyped: { value: Schema.String },
  Appended: {}
})

const Streamer = makeStreamer("InlineEditStreamer", (n) => Message.Tick({ n }))

const countTokens = (review: Review) => review.texts.reduce((sum, t) => sum + tokenize(t).length, 0)

/** Words of each rewrite that `tick` words into the stream have reached. */
const progress = (review: Review, tick: number) => {
  let left = tick
  return review.texts.map((t) => {
    const n = tokenize(t).length
    const used = Math.max(0, Math.min(n, left))
    left -= n
    return used
  })
}

const Model = Schema.Struct({
    paras: Paras,
    past: Schema.Array(Paras),
    future: Schema.Array(Paras),
    anchor: Schema.Number,
    head: Schema.Number,
    panel: Schema.Literals(["closed", "prompt", "review"]),
    instruction: Schema.String,
    review: Schema.NullOr(Review),
    run: Schema.Number,
    /** "N sentences rewritten", shown with Undo after a rewrite is accepted. */
    summary: Schema.String,
    draft: Schema.String,
    edited: Schema.Boolean,
    focusSeq: Schema.Number,
    focusTarget: Schema.String
  })
type M = typeof Model.Type

const focus = (m: M, target: string) => ({ focusSeq: m.focusSeq + 1, focusTarget: target })
const count = (m: M) => flat(m.paras).length
const span = (m: M) => (m.head < 0 ? [] : Array.from({ length: Math.abs(m.head - m.anchor) + 1 }, (_, i) => Math.min(m.head, m.anchor) + i))

/** Puts accepted rewrites into the document once every change is decided and nothing is still streaming. */
const settle = (m: M, review: Review): Partial<M> => {
  if (review.streaming || review.decided.some((d) => d === "")) return { review }
  const accepted = review.indices.filter((_, k) => review.decided[k] === "a")
  if (accepted.length === 0) return { review: null, panel: "closed", summary: "", ...focus(m, "doc") }
  let at = 0
  const paras = m.paras.map((p) =>
    p.map((s) => {
      const index = at++
      const k = review.indices.indexOf(index)
      return k >= 0 && review.decided[k] === "a" ? review.texts[k]! : s
    })
  )
  return {
    review: null,
    panel: "closed",
    paras,
    past: [...m.past, m.paras],
    future: [],
    edited: true,
    summary: `${plural(accepted.length, "sentence")} rewritten`,
    ...focus(m, "doc")
  }
}

const decide = (m: M, at: number, value: "a" | "r"): Partial<M> => {
  const review = m.review
  if (review === null) return {}
  const k = review.indices.indexOf(at)
  if (k < 0 || review.decided[k] !== "") return {}
  return settle(m, { ...review, decided: review.decided.map((d, i) => (i === k ? value : d)) })
}

/** Asks for a rewrite of the selected sentences in one style. */
const start = (m: M, style: number): Partial<M> => {
  const indices = span(m)
  if (indices.length === 0 || m.review !== null) return {}
  const sentences = flat(m.paras)
  const texts = indices.map((i) => rewriteOf(sentences[i]!, style))
  return {
    panel: "review",
    run: m.run + 1,
    review: { indices, style, decided: indices.map(() => ""), texts, streaming: true, tick: 0 }
  }
}

const move = (m: M, index: number, extend: boolean): Partial<M> => {
  const last = count(m) - 1
  const next = Math.max(0, Math.min(last, index))
  return extend && m.anchor >= 0 ? { head: next } : { anchor: next, head: next }
}


export const AiInlineEdit = Html.component({
  name: "AiInlineEditBlock",
  model: Model,
  message: Message
}).make({
  init: () => ({
    paras: START,
    past: [],
    future: [],
    anchor: -1,
    head: -1,
    panel: "closed" as const,
    instruction: "",
    review: null,
    run: 0,
    summary: "",
    draft: "",
    edited: false,
    focusSeq: 0,
    focusTarget: ""
  }),
  update: {
    Select: ($, { index, extend }) => ($.model.review !== null ? $.model : $.evolve({ ...move($.model, index, extend), summary: $.model.summary })),
    Move: ($, { delta, extend }) =>
      $.model.review !== null ? $.model : $.evolve(move($.model, ($.model.head < 0 ? (delta > 0 ? 0 : count($.model) - 1) : $.model.head + delta), extend)),
    Opened: ($) => {
      if ($.model.review !== null) return $.model
      const m = $.model
      const sel = m.head < 0 ? { anchor: 0, head: 0 } : {}
      return $.evolve({ ...sel, panel: "prompt", instruction: "", summary: "", ...focus(m, "prompt") })
    },
    Closed: ($) => ($.model.review !== null ? $.model : $.evolve({ panel: "closed", ...focus($.model, "doc") })),
    Typed: ($, { value }) => $.evolve({ instruction: value }),
    Chose: ($, { style }) => $.evolve(start($.model, style)),
    Submitted: ($) => {
      const typed = $.model.instruction.trim().toLowerCase()
      const style = typed.includes("short") ? 1 : typed.includes("clear") || typed.includes("plain") ? 2 : 0
      return $.model.panel === "prompt" ? $.evolve(start($.model, style)) : $.model
    },
    Tick: ($, { n }) => {
      const review = $.model.review
      if (review === null || !review.streaming) return $.model
      const total = countTokens(review)
      return $.evolve({ review: n >= total ? { ...review, tick: total, streaming: false } : { ...review, tick: n } })
    },
    Stopped: ($) => {
      const review = $.model.review
      if (review === null || !review.streaming) return $.model
      // Keep the changes that finished writing; drop the one in progress.
      const done = progress(review, review.tick).map((used, k) => used === tokenize(review.texts[k]!).length)
      const keep = review.indices.map((_, k) => done[k]!)
      const indices = review.indices.filter((_, k) => keep[k])
      if (indices.length === 0) return $.evolve({ review: null, panel: "closed", ...focus($.model, "doc") })
      const next: Review = {
        ...review,
        indices,
        texts: review.texts.filter((_, k) => keep[k]),
        decided: review.decided.filter((_, k) => keep[k]),
        streaming: false
      }
      return $.evolve({ review: next })
    },
    Accepted: ($, { at }) => $.evolve(decide($.model, at, "a")),
    Rejected: ($, { at }) => $.evolve(decide($.model, at, "r")),
    AcceptedAll: ($) => {
      const review = $.model.review
      if (review === null || review.streaming) return $.model
      return $.evolve(settle($.model, { ...review, decided: review.decided.map((d) => (d === "" ? "a" : d)) }))
    },
    Discarded: ($) => {
      const review = $.model.review
      if (review === null) return $.model
      return $.evolve(settle($.model, { ...review, streaming: false, decided: review.decided.map((d) => (d === "" ? "r" : d)) }))
    },
    Undone: ($) => {
      const m = $.model
      const before = m.past[m.past.length - 1]
      if (before === undefined || m.review !== null) return m
      return $.evolve({ paras: before, past: m.past.slice(0, -1), future: [...m.future, m.paras], summary: "", edited: m.past.length > 1 })
    },
    Redone: ($) => {
      const m = $.model
      const after = m.future[m.future.length - 1]
      if (after === undefined || m.review !== null) return m
      return $.evolve({ paras: after, future: m.future.slice(0, -1), past: [...m.past, m.paras], summary: "", edited: true })
    },
    Dismissed: ($) => $.evolve({ summary: "", ...focus($.model, "doc") }),
    DraftTyped: ($, { value }) => $.evolve({ draft: value }),
    Appended: ($) => {
      const m = $.model
      const text = m.draft.trim()
      if (text === "" || m.review !== null) return m
      const sentence = /[.!?]$/.test(text) ? text : `${text}.`
      const paras = m.paras.map((p, i) => (i === m.paras.length - 1 ? [...p, sentence] : p))
      return $.evolve({ paras, past: [...m.past, m.paras], future: [], draft: "", edited: true, summary: "" })
    }
  },
  view: (h, model) => {
    const review = model.review
    const streaming = review !== null && review.streaming
    const sentences = flat(model.paras)
    const lo = model.head < 0 ? -1 : Math.min(model.head, model.anchor)
    const hi = model.head < 0 ? -1 : Math.max(model.head, model.anchor)
    const written = review === null ? [] : progress(review, review.tick)
    const pending = review === null ? 0 : review.decided.filter((d) => d === "").length

    const promptTarget = review !== null ? Math.max(...review.indices) : hi

    // ----- A sentence, with its pending change ---------------------------------------------
    const sentence = (text: string, i: number) => {
      const k = review === null ? -1 : review.indices.indexOf(i)
      const selected = i >= lo && i <= hi
      const base = cn(
        "rounded-sm box-decoration-clone",
        selected && "bg-blue-500/30",
        i === model.head && !selected && "underline decoration-blue-400 decoration-2 underline-offset-4",
        i === model.head && selected && review === null && model.panel === "closed" && "underline decoration-blue-400 decoration-2 underline-offset-4"
      )
      const original = h.span
        .key(`s-${i}`)
        .attr("data-index", String(i))
        .attr("class", base)
        .on("click", (e: { readonly shift: boolean }) => Message.Select({ index: i, extend: e.shift }), { preventDefault: false })
        .children(`${text} `)
      if (review === null || k < 0) return [original]
      const decision = review.decided[k]
      if (decision === "r") return [original]
      const words = tokenize(review.texts[k]!)
      const n = written[k]!
      const complete = n === words.length
      const next = words.slice(0, n).join("")
      if (decision === "a") {
        return [h.span.key(`s-${i}`).attr("class", "rounded-sm").children(`${review.texts[k]} `)]
      }
      return [
        h.span
          .key(`s-${i}`)
          .attr("data-index", String(i))
          .attr("class", cn(base, "text-muted-foreground line-through decoration-orange-400/80"))
          .children(`${text} `),
        h.span
          .key(`n-${i}`)
          .attr("class", "rounded-sm bg-green-500/20 text-green-300")
          .children(next, streaming && !complete ? Caret(h) : ""),
        complete
          ? h.span.key(`d-${i}`).attr("class", "ml-2 inline-flex translate-y-0.5 items-center gap-1").children(
              Button(h, { variant: "outline", size: "icon-sm", className: "size-6 rounded-md" })
                .attr("type", "button")
                .attr("aria-label", `Accept the change to sentence ${i + 1}`)
                .on("click", Message.Accepted({ at: i }))
                .children(Icon(h, Check, { className: "size-3" })),
              Button(h, { variant: "outline", size: "icon-sm", className: "size-6 rounded-md" })
                .attr("type", "button")
                .attr("aria-label", `Reject the change to sentence ${i + 1}`)
                .on("click", Message.Rejected({ at: i }))
                .children(Icon(h, X, { className: "size-3" })),
              h.span.attr("class", "mr-1")
            )
          : ""
      ]
    }

    // ----- The panel under a paragraph ------------------------------------------------------
    const prompt = h.div
      .key("panel-prompt")
      .attr("class", "overflow-hidden rounded-xl border border-border bg-background")
      .children(
        h.div.attr("class", "flex items-center gap-3 p-1.5 pl-3").children(
          SparkleMark(h),
          Input(h, { className: "h-9 flex-1 border-ring bg-card text-base ring-2 ring-ring/40" })
            .attr("aria-label", `Ask for a change to ${plural(hi - lo + 1, "sentence")}`)
            .attr("placeholder", `Ask for a change to ${plural(hi - lo + 1, "sentence")}`)
            .attr("autocomplete", "off")
            .attr("data-focus", "prompt")
            .value(model.instruction)
            .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
            .on("keydown", ({ key }: { readonly key: string }) => (key === "Enter" ? Message.Submitted() : undefined), { preventDefault: false }),
          Button(h, { variant: "ghost", size: "icon-sm" })
            .attr("type", "button")
            .attr("aria-label", "Close the prompt")
            .on("click", Message.Closed())
            .children(Icon(h, X, { className: "size-4" }))
        ),
        h.ul.attr("class", "border-t border-border p-1.5").children(
          STYLES.map((s, i) =>
            h.li.key(`style-${i}`).children(
              h.button
                .attr("type", "button")
                .attr("class", "flex h-10 w-full items-center justify-between gap-4 rounded-md px-3 text-left text-sm text-foreground outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring")
                .on("click", Message.Chose({ style: i }))
                .children(h.span.children(s.name), h.span.attr("class", "text-xs text-muted-foreground").children(s.hint))
            )
          )
        )
      )

    const bar = (() => {
      if (review !== null) {
        return h.div
          .key("panel-review")
          .attr("class", "flex items-center justify-between gap-4 rounded-xl border border-border bg-background px-3 py-2.5")
          .children(
            h.p.attr("class", "text-sm text-muted-foreground").children(
              streaming ? `Rewriting ${plural(review.indices.length, "sentence")}` : "Accept or reject each change, or all at once"
            ),
            h.div.attr("class", "flex items-center gap-2").children(
              streaming
                ? Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold" })
                    .attr("type", "button")
                    .on("click", Message.Stopped())
                    .children(StopGlyph(h), "Stop")
                : [
                    Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold" })
                      .key("discard")
                      .attr("type", "button")
                      .on("click", Message.Discarded())
                      .children(Icon(h, X, { className: "size-3.5" }), "Discard"),
                    Button(h, { variant: "default", className: "h-8 gap-2 px-3 text-sm font-semibold" })
                      .key("accept-all")
                      .attr("type", "button")
                      .attr("aria-label", pending > 1 ? `Accept all ${pending} changes` : "Accept the change")
                      .on("click", Message.AcceptedAll())
                      .children(Icon(h, Check, { className: "size-3.5" }), "Accept all")
                  ]
            )
          )
      }
      if (model.summary !== "") {
        return h.div
          .key("panel-summary")
          .attr("class", "flex items-center justify-between gap-4 rounded-xl border border-border bg-background px-3 py-2.5")
          .children(
            h.p.attr("class", "flex items-center gap-2 text-sm text-foreground").children(
              Icon(h, Check, { className: "size-4 text-green-400" }),
              model.summary
            ),
            h.div.attr("class", "flex items-center gap-1").children(
              Button(h, { variant: "ghost", className: "h-8 gap-2 px-3 text-sm font-semibold text-foreground" })
                .attr("type", "button")
                .on("click", Message.Undone())
                .children(Icon(h, Undo2Icon, { className: "size-3.5" }), "Undo"),
              Button(h, { variant: "ghost", size: "icon-sm" })
                .attr("type", "button")
                .attr("aria-label", "Dismiss")
                .on("click", Message.Dismissed())
                .children(Icon(h, X, { className: "size-4" }))
            )
          )
      }
      return null
    })()

    // ----- The document ---------------------------------------------------------------------
    let at = 0
    const paragraphs = model.paras.flatMap((p, pi) => {
      const first = at
      const content = p.flatMap((s) => sentence(s, at++))
      const last = at - 1
      const showsPanel = promptTarget >= first && promptTarget <= last
      return [
        h.div.key(`p-${pi}`).children(h.p.children(...content)),
        showsPanel && model.panel === "prompt" ? prompt : "",
        showsPanel && model.panel !== "prompt" && bar !== null ? bar : ""
      ]
    })
    // A summary bar with no selection (after undo of the selection) sits after the last paragraph.
    const status =
      streaming
        ? "Rewriting"
        : review !== null
        ? `Rewrite ready. Review each change.`
        : model.head >= 0
        ? `In sentence ${model.head + 1} of ${sentences.length}`
        : "Select a sentence"

    const iconButton = (label: string, icon: typeof Undo2Icon, enabled: boolean, message: any) =>
      Button(h, { variant: "ghost", size: "icon-sm", className: "text-muted-foreground" })
        .attr("type", "button")
        .attr("aria-label", label)
        .attr("disabled", enabled ? undefined : "")
        .on("click", message)
        .children(Icon(h, icon, { className: "size-4" }))

    return h.section
      .attr("class", "w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .attr("aria-label", "Late cancellation policy")
      .onMount(Streamer({ run: model.run, on: streaming, total: review === null ? 0 : countTokens(review), ms: WORD_MS }))
      .on(
        "keydown",
        ({ key }: { readonly key: string }) => {
          if (key !== "Escape") return undefined
          if (streaming) return Message.Stopped()
          if (model.panel === "prompt") return Message.Closed()
          return undefined
        },
        { preventDefault: false }
      )
      .children(
        h.header.attr("class", "flex items-center justify-between gap-4 border-b border-border px-5 py-4").children(
          h.div.attr("class", "flex items-center gap-3").children(
            Avatar(h, { name: "Priya Nair", hue: "sky", className: "size-7 text-xs" }),
            h.div.children(
              h.h2.attr("class", "text-base font-semibold leading-5 text-foreground").children("Late cancellation policy"),
              h.p.attr("class", "text-xs leading-4 text-muted-foreground").children(
                `Priya Nair, Harbour Street, ${model.edited ? "edited" : "saved"}`
              )
            )
          ),
          h.div.attr("class", "flex items-center gap-1").children(
            iconButton("Undo", Undo2Icon, model.past.length > 0 && review === null, Message.Undone()),
            iconButton("Redo", Redo2Icon, model.future.length > 0 && review === null, Message.Redone()),
            Button(h, { variant: "outline", className: "ml-2 h-9 gap-2 px-3 text-sm font-semibold" })
              .attr("type", "button")
              .attr("aria-keyshortcuts", "Control+K Meta+K")
              .attr("disabled", review !== null ? "" : undefined)
              .on("click", Message.Opened())
              .children(
                Icon(h, SparklesIcon, { className: "size-4" }),
                "Rewrite",
                h.kbd.attr("class", "rounded border border-border bg-background px-1.5 font-mono text-xs font-normal text-muted-foreground").children("Ctrl K")
              )
          )
        ),
        h.div.attr("class", "px-5 py-5").onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget })).children(
          h.div
            .attr("tabindex", "0")
            .attr("role", "group")
            .attr("aria-roledescription", "document")
            .attr("aria-label", "Policy text. Arrows move between sentences, Shift with an arrow selects, Control K asks for a rewrite.")
            .attr("data-focus", "doc")
            .attr(
              "class",
              "flex flex-col gap-4 rounded-md text-base leading-7 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
            )
            .on(
              "keydown",
              (e: { readonly key: string; readonly shift: boolean; readonly ctrl: boolean; readonly meta: boolean; readonly alt: boolean }) => {
                const mod = e.ctrl || e.meta
                if (mod && e.key.toLowerCase() === "k") return Message.Opened()
                if (mod || e.alt) return undefined
                if (e.key === "ArrowRight" || e.key === "ArrowDown") return Message.Move({ delta: 1, extend: e.shift })
                if (e.key === "ArrowLeft" || e.key === "ArrowUp") return Message.Move({ delta: -1, extend: e.shift })
                return undefined
              },
              { preventDefault: true }
            )
            .children(...paragraphs),
          h.p.attr("role", "status").attr("class", "sr-only").children(status),
          h.div.attr("class", "mt-4 border-t border-dashed border-border pt-4").children(
            Input(h, { className: "h-10 bg-background text-base" })
              .attr("aria-label", "Add a sentence")
              .attr("placeholder", "Start a new sentence, for example: Please call")
              .attr("autocomplete", "off")
              .value(model.draft)
              .on("input", ({ value }: { readonly value: string }) => Message.DraftTyped({ value }))
              .on("keydown", ({ key }: { readonly key: string }) => (key === "Enter" ? Message.Appended() : undefined), { preventDefault: false })
          )
        )
      )
  }
})
