import { animate } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Presence, firstStyle, motion, presence, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"
import { Timer } from "./_motion-small-b.ts"

// TagInput: chip-based tag field with keyboard removal, paste splitting, and rejection feedback. Restyled onto the
// catalog's semantic tokens so every design system themes it.

const LEAVE = [0.4, 0, 1, 1] as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const CHIP = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const
const EXIT = { duration: 0.18, ease: LEAVE } as const
const INSTANT = { duration: 0 } as const

const REJECT_MS = 2400
const FLASH_MS = 460

export const cleanTag = (raw: string) => raw.trim().replace(/\s+/g, " ")

export const tagSplitter = (separators: ReadonlyArray<string>) =>
  new RegExp(`[${separators.map((s) => s.replace(/[\\\]^-]/g, "\\$&")).join("")}\\n\\r\\t]+`)

export type TagRejection = "duplicate" | "limit" | "invalid"

type Rejection = { readonly reason: TagRejection; readonly tag: string; readonly visible: boolean }

type TagModel = {
  readonly internal: ReadonlyArray<string>
  readonly draft: string
  readonly armed: number
  readonly rejection: Rejection | null
  readonly flashed: string | null
  readonly announcement: string
  readonly rejectSeq: number
  readonly flashSeq: number
  readonly focusSeq: number
  readonly gone: number
}

type TagContext = {
  readonly uid: string
  readonly tags: ReadonlyArray<string>
  readonly controlled: boolean
  readonly max: number | undefined
  readonly separators: ReadonlyArray<string>
  readonly allowDuplicates: boolean
}

type Step = { readonly s: TagModel; readonly changed: ReadonlyArray<string> | null }

/** `validate`: a function cannot be a prop, so each field's check waits here. */
const validators = new Map<string, (candidate: string, tags: Array<string>) => boolean>()

const dismiss = (s: TagModel): TagModel => ({
  ...s,
  rejection: s.rejection && s.rejection.visible ? { ...s.rejection, visible: false } : s.rejection,
  rejectSeq: s.rejectSeq + 1
})

const refuse = (s: TagModel, ctx: TagContext, reason: TagRejection, tag: string): TagModel => {
  const announcement = reason === "duplicate"
    ? `${tag} is already in the list.`
    : reason === "limit"
    ? `That is the limit of ${ctx.max} tags.`
    : `${tag} is not allowed here.`
  const next: TagModel = {
    ...s,
    rejection: { reason, tag, visible: true },
    rejectSeq: s.rejectSeq + 1,
    announcement
  }
  return reason === "duplicate" ? { ...next, flashed: tag, flashSeq: s.flashSeq + 1 } : next
}

const apply = (s: TagModel, ctx: TagContext, next: ReadonlyArray<string>): Step => ({
  s: ctx.controlled ? s : { ...s, internal: next },
  changed: next
})

/** `add`: tries each candidate in turn, keeps the good ones and reports the last failure. */
export const addTags = (s0: TagModel, ctx: TagContext, raws: ReadonlyArray<string>): Step & { readonly added: boolean } => {
  const next = [...ctx.tags]
  let added = 0
  let failure: { reason: TagRejection; tag: string } | null = null
  const check = validators.get(ctx.uid)

  for (const raw of raws) {
    const candidate = cleanTag(raw)
    if (!candidate) continue

    if (ctx.max !== undefined && next.length >= ctx.max) {
      failure = { reason: "limit", tag: candidate }
      break
    }

    if (!ctx.allowDuplicates) {
      const twin = next.find((t) => t.toLowerCase() === candidate.toLowerCase())
      if (twin) {
        failure = { reason: "duplicate", tag: twin }
        continue
      }
    }

    if (check && !check(candidate, next)) {
      failure = { reason: "invalid", tag: candidate }
      continue
    }

    next.push(candidate)
    added += 1
  }

  let s = s0
  let changed: ReadonlyArray<string> | null = null
  if (added > 0) {
    const applied = apply(s, ctx, next)
    changed = applied.changed
    s = dismiss({
      ...applied.s,
      draft: "",
      armed: -1,
      announcement: `${added === 1 ? next[next.length - 1] : `${added} tags`} added, ${next.length} total.`
    })
  }
  if (failure) s = refuse(s, ctx, failure.reason, failure.tag)
  return { s, changed, added: added > 0 }
}

export const removeTagAt = (s0: TagModel, ctx: TagContext, index: number): Step => {
  if (index < 0 || index >= ctx.tags.length) return { s: s0, changed: null }
  const gone = ctx.tags[index]
  const next = ctx.tags.filter((_, i) => i !== index)
  const applied = apply(s0, ctx, next)
  return {
    s: dismiss({ ...applied.s, armed: -1, announcement: `${gone} removed, ${next.length} left.` }),
    changed: applied.changed
  }
}

const armTag = (s: TagModel, ctx: TagContext, index: number): TagModel => ({
  ...s,
  armed: index,
  announcement: `${ctx.tags[index]} selected, press Backspace again to remove it.`
})

const armedOf = (s: TagModel, tags: ReadonlyArray<string>) => (s.armed >= tags.length ? -1 : s.armed)

type KeyInfo = { readonly key: string; readonly repeat: boolean; readonly start: number | null; readonly end: number | null }

/** The keys the input answers to, given what the view last drew (the original's `onKeyDown`). */
export const claimsKey = (
  { key, start, end }: { key: string; start: number | null; end: number | null },
  draft: string,
  tags: ReadonlyArray<string>,
  armedIndex: number,
  separators: ReadonlyArray<string>
): boolean => {
  if (key === "Enter" || separators.includes(key)) return true
  if (key === "Backspace" && draft === "") return true
  if (key === "Delete" && armedIndex >= 0) return true
  if (key === "ArrowLeft") return !(start !== 0 || end !== 0 || tags.length === 0)
  if (key === "ArrowRight" && armedIndex >= 0) return true
  if (key === "Escape" && armedIndex >= 0) return true
  return false
}

export const pressTagKey = (s: TagModel, ctx: TagContext, { key, repeat, start, end }: KeyInfo): Step => {
  const armedIndex = armedOf(s, ctx.tags)
  const none: Step = { s, changed: null }

  if (key === "Enter" || ctx.separators.includes(key)) {
    const r = addTags(s, ctx, [s.draft])
    return { s: r.s, changed: r.changed }
  }
  if (key === "Backspace" && s.draft === "") {
    if (repeat) return none
    if (armedIndex >= 0) return removeTagAt(s, ctx, armedIndex)
    if (ctx.tags.length > 0) return { s: armTag(s, ctx, ctx.tags.length - 1), changed: null }
    return none
  }
  if (key === "Delete" && armedIndex >= 0) {
    if (repeat) return none
    return removeTagAt(s, ctx, armedIndex)
  }
  if (key === "ArrowLeft") {
    if (start !== 0 || end !== 0 || ctx.tags.length === 0) return none
    return { s: armTag(s, ctx, armedIndex < 0 ? ctx.tags.length - 1 : Math.max(0, armedIndex - 1)), changed: null }
  }
  if (key === "ArrowRight" && armedIndex >= 0) {
    if (armedIndex >= ctx.tags.length - 1) return { s: { ...s, armed: -1 }, changed: null }
    return { s: armTag(s, ctx, armedIndex + 1), changed: null }
  }
  if (key === "Escape" && armedIndex >= 0) return { s: { ...s, armed: -1 }, changed: null }
  return none
}

const TagMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Key: { key: Schema.String, repeat: Schema.Boolean, start: Schema.NullOr(Schema.Number), end: Schema.NullOr(Schema.Number) },
  Pasted: { text: Schema.String },
  Blurred: {},
  Added: { raws: Schema.Array(Schema.String) },
  Removed: { index: Schema.Number, refocus: Schema.Boolean },
  RejectExpired: { seq: Schema.Number },
  FlashExpired: { seq: Schema.Number },
  Gone: {},
  Noop: {}
})

export const TagInputEvents = UiSchema.TaggedEnum({
  Changed: { tags: Schema.Array(Schema.String) }
})

const RejectionSchema = Schema.NullOr(
  Schema.Struct({
    reason: Schema.Literals(["duplicate", "limit", "invalid"]),
    tag: Schema.String,
    visible: Schema.Boolean
  })
)

/** Focuses the input whenever `seq` changes (`inputRef.current?.focus()`). */
const FocusInput = behavior(
  "IxTagFocus",
  { seq: Schema.Number },
  ({ node, args }) => {
    let seq = args.seq
    return Object.assign(() => undefined, {
      update: (next: typeof args) => {
        if (next.seq === seq) return
        seq = next.seq
        node.focus()
      }
    })
  },
  { restart: "update" }
)

type Spot = { left: number; top: number; width: number; height: number }

/**
 * The list's layout: `layout="position"` on every child (a chip that moves
 * glides there on `CHIP`, never scaled), the `popLayout` pop of a chip that is
 * leaving (it is taken out of the flow where it stood, so the rest close up),
 * and a press on the list's own padding focusing the input.
 */
const FlipList = behavior(
  "IxTagFlip",
  { deps: Schema.String, still: Schema.Boolean, inputId: Schema.String },
  ({ node, args }) => {
    let current = args
    const spots = new Map<string, Spot>()
    const popped = new Set<string>()

    const read = (el: HTMLElement): Spot => ({
      left: el.offsetLeft,
      top: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight
    })

    const sync = (glide: boolean) => {
      const children = (Array.from(node.children) as Array<HTMLElement>).filter((el) => el.dataset.flip !== undefined)
      const live = new Set(children.map((el) => el.dataset.flip!))
      for (const key of [...spots.keys()]) if (!live.has(key)) spots.delete(key)
      for (const key of [...popped]) if (!live.has(key)) popped.delete(key)

      // popLayout: a leaving chip keeps its box but leaves the flow.
      for (const el of children) {
        const key = el.dataset.flip!
        const leaving = el.dataset.leaving === "true"
        if (leaving && !popped.has(key)) {
          const box = spots.get(key)
          if (box !== undefined) {
            el.style.position = "absolute"
            el.style.left = `${box.left}px`
            el.style.top = `${box.top}px`
            el.style.width = `${box.width}px`
            el.style.height = `${box.height}px`
            popped.add(key)
          }
        } else if (!leaving && popped.has(key)) {
          el.style.position = ""
          el.style.left = ""
          el.style.top = ""
          el.style.width = ""
          el.style.height = ""
          popped.delete(key)
        }
      }

      for (const el of children) {
        const key = el.dataset.flip!
        if (popped.has(key)) continue
        const now = read(el)
        const before = spots.get(key)
        if (glide && before !== undefined && (Math.abs(before.left - now.left) > 0.5 || Math.abs(before.top - now.top) > 0.5)) {
          const transform = getComputedStyle(el).transform
          const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform)
          const x = before.left + matrix.m41 - now.left
          const y = before.top + matrix.m42 - now.top
          animate(el, { x: [x, 0], y: [y, 0] }, CHIP as never)
        }
        spots.set(key, now)
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.target !== node) return
      event.preventDefault()
      document.getElementById(current.inputId)?.focus()
    }
    node.addEventListener("pointerdown", onPointerDown)
    sync(false)

    return Object.assign(() => node.removeEventListener("pointerdown", onPointerDown), {
      update: (next: typeof args) => {
        current = next
        sync(!next.still)
      }
    })
  },
  { restart: "update" }
)

/** What each field last drew: its chips (each with a fixed entrance), and the ones still leaving. */
type Chip = { readonly tag: string; readonly key: string; readonly id: number; readonly skipEntrance: boolean }
const drawn = new Map<string, { chips: Map<string, Chip>; leaving: Map<string, Chip>; next: number; first: boolean }>()

const contextOf = ($: any): TagContext => ({
  uid: $.props.uid,
  tags: $.props.value ?? $.model.internal,
  controlled: $.props.value !== undefined,
  max: $.props.max,
  separators: $.props.separators,
  allowDuplicates: $.props.allowDuplicates
})

const finish = ($: any, step: Step) => {
  const evolved = $.evolve(step.s as any)
  return step.changed === null ? evolved : evolved.emit(TagInputEvents.Changed({ tags: [...step.changed] }))
}

function closeGlyph(h: Html.H<any>) {
  return h.svg
    .key("glyph")
    .attrs({
      viewBox: "0 0 10 10",
      "aria-hidden": "true",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.6",
      "stroke-linecap": "round"
    })
    .attr("class", "size-[0.5625rem]")
    .children(h.path.attr("d", "M2.6 2.6 7.4 7.4M7.4 2.6 2.6 7.4"))
}

/**
 * The field, and with it `useTagInput`: its model (`TagInputModel`), messages
 * (`TagInputMessage`: `Typed`, `Key`, `Pasted`, `Blurred`, `Added`, `Removed`),
 * event (`TagInputEvents.Changed`) and the transitions as plain functions
 * (`addTags`, `removeTagAt`, `pressTagKey`, `claimsKey`). `props.value` makes it
 * controlled; `validate` waits in a registry because a function cannot be a prop.
 */
export const TagInputField = Html.component({
  name: "IxTagInput",
  props: Schema.Struct({
    uid: Schema.String,
    value: Schema.optional(Schema.Array(Schema.String)),
    defaultValue: Schema.optional(Schema.Array(Schema.String)),
    max: Schema.optional(Schema.Number),
    separators: Schema.Array(Schema.String),
    allowDuplicates: Schema.Boolean,
    label: Schema.optional(Schema.String),
    placeholder: Schema.String,
    hint: Schema.String,
    className: Schema.String
  }),
  model: Schema.Struct({
    internal: Schema.Array(Schema.String),
    draft: Schema.String,
    armed: Schema.Number,
    rejection: RejectionSchema,
    flashed: Schema.NullOr(Schema.String),
    announcement: Schema.String,
    rejectSeq: Schema.Number,
    flashSeq: Schema.Number,
    focusSeq: Schema.Number,
    gone: Schema.Number
  }),
  message: TagMessage,
  events: TagInputEvents
}).make({
  init: ($) => ({
    internal: [...($.props.defaultValue ?? [])],
    draft: "",
    armed: -1,
    rejection: null,
    flashed: null,
    announcement: "",
    rejectSeq: 0,
    flashSeq: 0,
    focusSeq: 0,
    gone: 0
  }),
  update: {
    Typed: ($, { value }) => $.evolve(dismiss({ ...($.model as TagModel), draft: value, armed: -1 }) as any),
    Key: ($, key) => finish($, pressTagKey($.model as TagModel, contextOf($), key)),
    Pasted: ($, { text }) => {
      const ctx = contextOf($)
      return finish($, addTags($.model as TagModel, ctx, text.split(tagSplitter(ctx.separators))))
    },
    Blurred: ($) => ($.model.armed === -1 ? $.model : $.evolve({ armed: -1 })),
    Added: ($, { raws }) => finish($, addTags($.model as TagModel, contextOf($), raws)),
    Removed: ($, { index, refocus }) => {
      const step = removeTagAt($.model as TagModel, contextOf($), index)
      return finish($, refocus ? { ...step, s: { ...step.s, focusSeq: step.s.focusSeq + 1 } } : step)
    },
    RejectExpired: ($, { seq }) =>
      $.model.rejectSeq !== seq || $.model.rejection === null
        ? $.model
        : $.evolve({ rejection: { ...$.model.rejection, visible: false } }),
    FlashExpired: ($, { seq }) => ($.model.flashSeq === seq && $.model.flashed !== null ? $.evolve({ flashed: null }) : $.model),
    Gone: ($) => $.evolve({ gone: $.model.gone + 1 }),
    Noop: ($) => $.model
  },
  view: (h, model) => {
    const { uid, label, placeholder, hint, className, separators, max } = h.props
    const tags = ((h.props.value ?? model.internal) as ReadonlyArray<string>)
    const { draft, flashed, announcement } = model
    const rejection = model.rejection as Rejection | null
    const armedIndex = armedOf(model as TagModel, tags)
    const reduced = reducedMotion()
    const inputId = `${uid}-tag-input`
    const hintId = `${uid}-tag-hint`
    const pastePattern = tagSplitter(separators)

    const seen = new Map<string, number>()
    const rows = tags.map((tag) => {
      const n = seen.get(tag) ?? 0
      seen.set(tag, n + 1)
      return { tag, key: n === 0 ? tag : `${tag}#${n}` }
    })

    // `<AnimatePresence initial={false} mode="popLayout">`: chips there from the start skip their entrance, and a chip
    // that left keeps its place in the list until its exit has finished.
    let memory = drawn.get(uid)
    if (memory === undefined) {
      memory = { chips: new Map(), leaving: new Map(), next: 0, first: true }
      drawn.set(uid, memory)
    }
    const now = new Map<string, Chip>()
    for (const row of rows) {
      const prior = memory.chips.get(row.key) ?? memory.leaving.get(row.key)
      now.set(
        row.key,
        prior !== undefined && prior.tag === row.tag
          ? prior
          : { tag: row.tag, key: row.key, id: memory.next++, skipEntrance: memory.first }
      )
    }
    for (const [chipKey, chip] of memory.chips) if (!now.has(chipKey)) memory.leaving.set(chipKey, chip)
    for (const chipKey of now.keys()) memory.leaving.delete(chipKey)
    memory.chips = now
    memory.first = false

    const entries: Array<{ chip: Chip; present: boolean; index: number }> = [
      ...rows.map((row, index) => ({ chip: now.get(row.key)!, present: true, index })),
      ...[...memory.leaving.values()].map((chip) => ({ chip, present: false, index: -1 }))
    ]

    const message = !rejection
      ? ""
      : rejection.reason === "duplicate"
      ? `${rejection.tag} is already in the list`
      : rejection.reason === "limit"
      ? `That is the limit of ${max} tags`
      : `${rejection.tag} is not allowed here`
    const showMessage = rejection?.visible === true

    const fade = (name: string, opacity: number) => {
      const options = { initial: false as const, animate: { opacity }, transition: reduced ? INSTANT : CROSSFADE }
      return { style: freeze(uid, name, () => firstStyle(options)), mount: motion(options) }
    }
    const hintFade = fade("hint", showMessage ? 0 : 1)
    const messageFade = fade("message", showMessage ? 1 : 0)

    const chipView = ({ chip, present, index }: { chip: Chip; present: boolean; index: number }) => {
      const lit = present && (armedIndex === index || flashed === chip.tag)
      const options = {
        initial: reduced ? (false as const) : { opacity: 0, scale: 0.9 },
        animate: { opacity: 1, scale: 1 },
        exit: reduced ? { opacity: 0, transition: INSTANT } : { opacity: 0, scale: 0.9, transition: EXIT },
        transition: reduced ? INSTANT : CHIP,
        initialOnMount: chip.skipEntrance ? false : true
      }
      return Presence(h as any, {
        key: `${uid}-chip-${chip.id}`,
        props: presence({ present, ...options }),
        onEmit: { ExitComplete: () => TagMessage.Gone() },
        view: (p: any) =>
          p
            .element(
              h.li
                .attr("role", "listitem")
                .attr("data-flip", chip.key)
                .attr("data-leaving", present ? "false" : "true")
                .attr(
                  "class",
                  `flex h-6 max-w-full shrink-0 select-none items-center gap-1 rounded-md border pl-2 pr-1.5 text-[0.7813rem] transition-[background-color,border-color,box-shadow,color] duration-fast ${
                    lit
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-card text-card-foreground shadow-sm"
                  }`
                )
            )
            ?.children(
              h.span.key("tag").attr("class", "truncate").children(chip.tag),
              h.button
                .key("remove")
                .attrs({ type: "button", tabindex: "-1", "aria-label": `Remove ${chip.tag}` })
                .attr(
                  "class",
                  `-mr-0.5 grid size-[0.875rem] shrink-0 place-items-center rounded-sm transition-colors duration-fast ${
                    lit
                      ? "text-primary-foreground/70 hover:text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`
                )
                .on("mousedown", TagMessage.Noop(), { preventDefault: "always" })
                .on("click", TagMessage.Removed({ index, refocus: true }))
                .children(closeGlyph(h))
            )
      } as any)
    }

    const deps = JSON.stringify([tags, draft, entries.map((e) => [e.chip.id, e.present])])

    return h.div
      .attr("class", cn("w-full", className))
      .children(
        label
          ? h.label
            .key("label")
            .attr("for", inputId)
            .attr("class", "mb-1.5 block text-[0.7813rem] font-medium text-foreground")
            .children(label)
          : "",
        h.ul
          .key("list")
          .attr(
            "class",
            "relative flex max-h-[7.25rem] min-h-10 list-none flex-wrap items-center gap-1.5 overflow-y-auto overscroll-contain rounded-lg border-2 border-border bg-muted p-[0.25rem] shadow-inner transition-[background-color,border-color,box-shadow] duration-fast focus-within:border-ring focus-within:bg-card focus-within:shadow-none"
          )
          .onMount(FlipList({ deps, still: reduced, inputId }))
          .children(
            entries.map(chipView) as any,
            h.li
              .key("field")
              .attr("data-flip", "field")
              .attr("data-leaving", "false")
              .attr("class", "relative flex h-6 flex-1")
              .children(
                h.span
                  .key("ghost")
                  .attr("aria-hidden", "true")
                  .attr("class", "pointer-events-none invisible max-w-56 overflow-hidden whitespace-pre px-1 text-[0.7813rem]")
                  .children(draft || placeholder),
                h.input
                  .key("input")
                  .value(draft)
                  .attrs({
                    id: inputId,
                    type: "text",
                    "aria-describedby": hintId,
                    "aria-label": label ? undefined : "Tags",
                    placeholder,
                    autocomplete: "off",
                    autocapitalize: "off",
                    autocorrect: "off",
                    spellcheck: "false",
                    enterkeyhint: "done"
                  })
                  .attr(
                    "class",
                    "absolute inset-0 h-full w-full bg-transparent px-1 text-[0.7813rem] text-foreground outline-none placeholder:text-muted-foreground/70"
                  )
                  .on("input", ({ value }: { value: string }) => TagMessage.Typed({ value }))
                  .on(
                    "keydown",
                    (e: { key: string; composing: boolean; repeat: boolean; selectionStart: number | null; selectionEnd: number | null }) =>
                      !e.composing &&
                        claimsKey({ key: e.key, start: e.selectionStart, end: e.selectionEnd }, draft, tags, armedIndex, separators)
                        ? TagMessage.Key({ key: e.key, repeat: e.repeat, start: e.selectionStart, end: e.selectionEnd })
                        : undefined,
                    { preventDefault: true }
                  )
                  .on(
                    "paste",
                    ({ text }: { text: string }) => (pastePattern.test(text) ? TagMessage.Pasted({ text }) : undefined),
                    { preventDefault: true }
                  )
                  .on("blur", TagMessage.Blurred())
                  .onMount(FocusInput({ seq: model.focusSeq }))
              )
          ),
        h.div
          .key("foot")
          .attr("class", "mt-1.5 flex items-baseline justify-between gap-3")
          .onMount(
            Timer({ token: `reject-${model.rejectSeq}`, ms: rejection?.visible ? REJECT_MS : -1 }).pipe(
              Mount.map(() => TagMessage.RejectExpired({ seq: model.rejectSeq }))
            )
          )
          .children(
            h.div
              .key("messages")
              .attr("class", "grid min-w-0 flex-1")
              .children(
                h.p
                  .key("hint")
                  .attr("id", hintId)
                  .attr("class", "col-start-1 row-start-1 truncate text-[0.7188rem] text-muted-foreground")
                  .style(hintFade.style)
                  .onMount(hintFade.mount)
                  .children(hint),
                h.p
                  .key("message")
                  .attr("aria-hidden", "true")
                  .attr("class", "col-start-1 row-start-1 truncate text-[0.7188rem] text-foreground")
                  .style(messageFade.style)
                  .onMount(messageFade.mount)
                  .children(message)
              ),
            max === undefined
              ? ""
              : h.p
                .key("count")
                .attr("class", "shrink-0 text-[0.7188rem] tabular-nums text-muted-foreground")
                .children(
                  h.span
                    .key("figure")
                    .attr("class", "inline-grid justify-items-end")
                    .children(
                      h.span.key("widest").attr("aria-hidden", "true").attr("class", "invisible col-start-1 row-start-1").children(String(max)),
                      h.span.key("now").attr("class", "col-start-1 row-start-1").children(String(tags.length))
                    ),
                  h.span.key("of").children(` / ${max}`)
                )
          ),
        h.span
          .key("status")
          .attrs({ role: "status", "aria-live": "polite", "aria-atomic": "true" })
          .attr("class", "sr-only")
          .onMount(
            Timer({ token: `flash-${model.flashSeq}`, ms: flashed !== null ? FLASH_MS : -1 }).pipe(
              Mount.map(() => TagMessage.FlashExpired({ seq: model.flashSeq }))
            )
          )
          .children(announcement)
      )
  }
})

export interface TagInputOptions<M> {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly value?: ReadonlyArray<string> | undefined
  readonly defaultValue?: ReadonlyArray<string> | undefined
  readonly onChange?: ((tags: Array<string>) => M | undefined) | undefined
  readonly max?: number | undefined
  readonly separators?: ReadonlyArray<string> | undefined
  readonly allowDuplicates?: boolean | undefined
  readonly validate?: ((candidate: string, tags: Array<string>) => boolean) | undefined
  readonly label?: string | undefined
  readonly placeholder?: string | undefined
  readonly hint?: string | undefined
  readonly className?: string | undefined
}

/** A field of chips: Enter or a separator adds, Backspace twice removes, a paste splits. */
export const TagInput = <M>(h: Html.H<M>, o: TagInputOptions<M>) => {
  const uid = h.id("tag-input", o.key)
  if (o.validate) validators.set(uid, o.validate)
  else validators.delete(uid)
  return TagInputField(h, {
    key: o.key,
    props: {
      uid,
      ...(o.value === undefined ? {} : { value: [...o.value] }),
      ...(o.defaultValue === undefined ? {} : { defaultValue: [...o.defaultValue] }),
      ...(o.max === undefined ? {} : { max: o.max }),
      separators: [...(o.separators ?? [","])],
      allowDuplicates: o.allowDuplicates ?? false,
      ...(o.label === undefined ? {} : { label: o.label }),
      placeholder: o.placeholder ?? "Add a tag",
      hint: o.hint ?? "Enter adds · Backspace removes",
      className: o.className ?? ""
    },
    onEmit: { Changed: ({ tags }: { tags: ReadonlyArray<string> }) => o.onChange?.([...tags]) }
  } as any)
}

export { TagMessage as TagInputMessage }
export type { TagModel as TagInputModel }
