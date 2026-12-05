import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ArrowUp, BookOpen, Check, ChevronRight, Icon, Image as ImageIcon, Loader2, Paperclip, Plus, X } from "@/lib/icons"
import { reactTaskCommand } from "@/lib/react-task"
import { behavior, shape } from "./_ai-shared.ts"
import styles from "./ai-agent-input.module.css"

// AiAgentInput: a prompt box with an editable field (skill pills flow inline),
// a "+" menu (attachments, skills, model), a "/" command palette, an Enhance
// Prompt / Revert / Stop flow and a send button.
// Ported from https://www.aicss.dev/components/ai-agent-input
//
// How it maps to the React original
//
// - The field is a `contenteditable` div whose children the page never
//   renders: skill pills are DOM nodes the editor mount builds, as in the
//   original. One mount on the field (`Editor`) holds what the original keeps
//   in refs (the saved caret, the "/" token) and does the DOM work: input,
//   keys, pill removal, inserting pills, writing the enhanced or restored
//   text, focusing, and the height animation of the frame. It reports the text
//   and the "/" state as messages.
// - Everything the page draws (menus, chips, notice, the Enhance pill and its
//   exit) comes from the Model. A mount on the root runs the enhance request
//   (with its AbortController) and the timers that remove attachment chips.
// - Anything that must read the DOM at the moment of a click (the text before
//   an enhance, the frame height before a swap) is a mount on that button.

const ENHANCED =
  "This is an example prompt, rewritten to be clear and specific: state the goal, add the relevant context and constraints, define the expected output format and tone, and note any assumptions. Ask a clarifying question first if key details are missing."

/**
 * Turn a raw prompt into an improved one. This is the integration seam:
 * replace the mock body with a real request to your model/API. The component
 * only depends on it resolving to the enhanced prompt string (and honouring
 * the AbortSignal so an in-flight call can be cancelled).
 */
async function mockEnhance(_prompt: string, signal?: AbortSignal): Promise<string> {
  await new Promise((r) => setTimeout(r, 2500))
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError")
  return ENHANCED
}

const MODELS = [
  {
    id: "claude-opus-4.8",
    name: "Claude Opus 4.8",
    desc: "Anthropic's most capable model, best for complex, multi-step reasoning.",
    context: "200k context window"
  },
  {
    id: "gpt-5.6",
    name: "GPT-5.6",
    desc: "OpenAI's flagship, with strong all-round performance and tool use.",
    context: "400k context window"
  },
  {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    desc: "Google's long-context model, great for large documents and codebases.",
    context: "1M context window"
  }
] as const

const SKILLS = [
  { id: "deep-research", name: "Deep Research" },
  { id: "code-review", name: "Code Review" },
  { id: "web-search", name: "Web Search" },
  { id: "summarize", name: "Summarize" }
] as const

const skillName = (id: string) => SKILLS.find((sk) => sk.id === id)?.name ?? id

const slashResults = (query: string) => SKILLS.filter((sk) => sk.name.toLowerCase().includes(query.toLowerCase()))

const escapeHtml = (str: string) =>
  str.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] ?? c))

// Official brand marks (from Wikimedia Commons). ChatGPT is monochrome and
// follows the text colour; Claude uses Anthropic's orange; Gemini keeps its
// original radial gradient.
const ModelIcon = <M>(h: Html.H<M>, id: string) => {
  const svg = (attrs: Record<string, string>, ...children: ReadonlyArray<any>) =>
    (h.svg as any).attrs({ width: "12", height: "12", ...attrs, "aria-hidden": "true" }).children(...children)
  if (id.startsWith("gpt")) {
    return svg(
      { viewBox: "0 0 320 320", fill: "currentColor" },
      shape(h, "path", {
        d: "m297.06 130.97c7.26-21.79 4.76-45.66-6.85-65.48-17.46-30.4-52.56-46.04-86.84-38.68-15.25-17.18-37.16-26.95-60.13-26.81-35.04-.08-66.13 22.48-76.91 55.82-22.51 4.61-41.94 18.7-53.31 38.67-17.59 30.32-13.58 68.54 9.92 94.54-7.26 21.79-4.76 45.66 6.85 65.48 17.46 30.4 52.56 46.04 86.84 38.68 15.24 17.18 37.16 26.95 60.13 26.8 35.06.09 66.16-22.49 76.94-55.86 22.51-4.61 41.94-18.7 53.31-38.67 17.57-30.32 13.55-68.51-9.94-94.51zm-120.28 168.11c-14.03.02-27.62-4.89-38.39-13.88.49-.26 1.34-.73 1.89-1.07l63.72-36.8c3.26-1.85 5.26-5.32 5.24-9.07v-89.83l26.93 15.55c.29.14.48.42.52.74v74.39c-.04 33.08-26.83 59.9-59.91 59.97zm-128.84-55.03c-7.03-12.14-9.56-26.37-7.15-40.18.47.28 1.3.79 1.89 1.13l63.72 36.8c3.23 1.89 7.23 1.89 10.47 0l77.79-44.92v31.1c.02.32-.13.63-.38.83l-64.41 37.19c-28.69 16.52-65.33 6.7-81.92-21.95zm-16.77-139.09c7-12.16 18.05-21.46 31.21-26.29 0 .55-.03 1.52-.03 2.2v73.61c-.02 3.74 1.98 7.21 5.23 9.06l77.79 44.91-26.93 15.55c-.27.18-.61.21-.91.08l-64.42-37.22c-28.63-16.58-38.45-53.21-21.95-81.89zm221.26 51.49-77.79-44.92 26.93-15.54c.27-.18.61-.21.91-.08l64.42 37.19c28.68 16.57 38.51 53.26 21.94 81.94-7.01 12.14-18.05 21.44-31.2 26.28v-75.81c.03-3.74-1.96-7.2-5.2-9.06zm26.8-40.34c-.47-.29-1.3-.79-1.89-1.13l-63.72-36.8c-3.23-1.89-7.23-1.89-10.47 0l-77.79 44.92v-31.1c-.02-.32.13-.63.38-.83l64.41-37.16c28.69-16.55 65.37-6.7 81.91 22 6.99 12.12 9.52 26.31 7.15 40.1zm-168.51 55.43-26.94-15.55c-.29-.14-.48-.42-.52-.74v-74.39c.02-33.12 26.89-59.96 60.01-59.94 14.01 0 27.57 4.92 38.34 13.88-.49.26-1.33.73-1.89 1.07l-63.72 36.8c-3.26 1.85-5.26 5.31-5.24 9.06l-.04 89.79zm14.63-31.54 34.65-20.01 34.65 20v40.01l-34.65 20-34.65-20z"
      })
    )
  }
  if (id.startsWith("claude")) {
    return svg(
      { viewBox: "0 0 100 100", fill: "oklch(0.6724 0.1308 38.7559)" },
      shape(h, "path", {
        d: "m19.6 66.5 19.7-11 .3-1-.3-.5h-1l-3.3-.2-11.2-.3L14 53l-9.5-.5-2.4-.5L0 49l.2-1.5 2-1.3 2.9.2 6.3.5 9.5.6 6.9.4L38 49.1h1.6l.2-.7-.5-.4-.4-.4L29 41l-10.6-7-5.6-4.1-3-2-1.5-2-.6-4.2 2.7-3 3.7.3.9.2 3.7 2.9 8 6.1L37 36l1.5 1.2.6-.4.1-.3-.7-1.1L33 25l-6-10.4-2.7-4.3-.7-2.6c-.3-1-.4-2-.4-3l3-4.2L28 0l4.2.6L33.8 2l2.6 6 4.1 9.3L47 29.9l2 3.8 1 3.4.3 1h.7v-.5l.5-7.2 1-8.7 1-11.2.3-3.2 1.6-3.8 3-2L61 2.6l2 2.9-.3 1.8-1.1 7.7L59 27.1l-1.5 8.2h.9l1-1.1 4.1-5.4 6.9-8.6 3-3.5L77 13l2.3-1.8h4.3l3.1 4.7-1.4 4.9-4.4 5.6-3.7 4.7-5.3 7.1-3.2 5.7.3.4h.7l12-2.6 6.4-1.1 7.6-1.3 3.5 1.6.4 1.6-1.4 3.4-8.2 2-9.6 2-14.3 3.3-.2.1.2.3 6.4.6 2.8.2h6.8l12.6 1 3.3 2 1.9 2.7-.3 2-5.1 2.6-6.8-1.6-16-3.8-5.4-1.3h-.8v.4l4.6 4.5 8.3 7.5L89 80.1l.5 2.4-1.3 2-1.4-.2-9.2-7-3.6-3-8-6.8h-.5v.7l1.8 2.7 9.8 14.7.5 4.5-.7 1.4-2.6 1-2.7-.6-5.8-8-6-9-4.7-8.2-.5.4-2.9 30.2-1.3 1.5-3 1.2-2.5-2-1.4-3 1.4-6.2 1.6-8 1.3-6.4 1.2-7.9.7-2.6v-.2H49L43 72l-9 12.3-7.2 7.6-1.7.7-3-1.5.3-2.8L24 86l10-12.8 6-7.9 4-4.6-.1-.5h-.3L17.2 77.4l-4.7.6-2-2 .2-3 1-1 8-5.5Z"
      })
    )
  }
  return svg(
    { viewBox: "0 0 16 16", fill: "none" },
    shape(h, "path", {
      d: "M16 8.016A8.522 8.522 0 0 0 8.016 16h-.032A8.521 8.521 0 0 0 0 8.016v-.032A8.521 8.521 0 0 0 7.984 0h.032A8.522 8.522 0 0 0 16 7.984v.032z",
      fill: "url(#pi-gemini-grad)"
    }),
    shape(
      h,
      "defs",
      {},
      shape(
        h,
        "radialGradient",
        {
          id: "pi-gemini-grad",
          cx: "0",
          cy: "0",
          r: "1",
          gradientUnits: "userSpaceOnUse",
          gradientTransform: "matrix(16.1326 5.4553 -43.70045 129.2322 1.588 6.503)"
        },
        shape(h, "stop", { offset: ".067", "stop-color": "oklch(0.596 0.1357 304.0841)" }),
        shape(h, "stop", { offset: ".343", "stop-color": "oklch(0.6156 0.1278 260.185)" }),
        shape(h, "stop", { offset: ".672", "stop-color": "oklch(0.6735 0.1428 237.848)" })
      )
    )
  )
}

// -----------------------------------------------------------------------------
// Messages
// -----------------------------------------------------------------------------

const Phase = Schema.Literals(["idle", "enhancing", "enhanced"])
type Phase = typeof Phase.Type
const Notice = Schema.Literals(["none", "failed", "stopped"])

const AttachmentKind = Schema.Literals(["image", "file"])
const Attachment = Schema.Struct({ id: Schema.Number, name: Schema.String, kind: AttachmentKind })

/** What a pointer event sets, applied a task later as React renders it. */
const PointerKind = Schema.Literals(["slashIndex", "slashKeyboardOff", "skillsOpen", "skillsClose", "hoveredModel"])

const AiMessage = UiSchema.TaggedEnum({
  /** The field's `input`: its text, and the "/" token at the caret. */
  Edited: { value: Schema.String, slashOpen: Schema.Boolean, slashQuery: Schema.String },
  /** The field's text changed without typing (a pill came or went). */
  Synced: { value: Schema.String },
  SlashClosed: {},
  SlashMoved: { delta: Schema.Number },
  SlashAccepted: {},
  SlashPicked: { id: Schema.String },
  /** Pointer events: the ref writes of the original happen now, the state a task later (`PointerApplied`). */
  SlashHovered: { index: Schema.Number },
  SlashMouseMoved: {},
  Sent: {},
  SendPressed: {},
  MenuToggled: {},
  MenuClosed: {},
  SkillsOpened: {},
  SkillsClosed: {},
  ModelHovered: { id: Schema.String },
  PointerApplied: { kind: PointerKind, index: Schema.Number, id: Schema.String },
  ModelPicked: { id: Schema.String },
  SkillPicked: { id: Schema.String },
  FilesAdded: { fallback: AttachmentKind, files: Schema.Array(Schema.Struct({ name: Schema.String, image: Schema.Boolean })) },
  AttachmentRemoveRequested: { id: Schema.Number },
  AttachmentRemoved: { id: Schema.Number },
  /** The Enhance / Revert pill, or the notice's "Try again": the text and frame height at the click. */
  PillPressed: { pre: Schema.String, from: Schema.Number },
  StopPressed: { from: Schema.Number },
  PillExited: {},
  EnhanceSucceeded: { run: Schema.Number, html: Schema.String, from: Schema.Number },
  EnhanceFailed: { run: Schema.Number }
})

const PointerTask = reactTaskCommand(
  "AiAgentInputPointerTask",
  { kind: PointerKind, index: Schema.Number, id: Schema.String },
  ({ kind, index, id }) => AiMessage.PointerApplied({ kind, index, id })
)

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

/** The `onEnhance` of each instance (a function cannot be a prop). */
const enhancers = new Map<string, (prompt: string, signal?: AbortSignal) => Promise<string>>()

const frameOf = (node: Element): HTMLElement | null => node.closest(`.${styles.wrap}`)?.querySelector<HTMLElement>(`.${styles.frame}`) ?? null

const editorOf = (node: Element): HTMLElement | null => node.closest(`.${styles.wrap}`)?.querySelector<HTMLElement>('[role="textbox"]') ?? null

/**
 * The root: the enhance request (started when the phase becomes "enhancing",
 * aborted when it stops being so or the component goes away) and the 200 ms
 * that remove an attachment chip after its exit animation starts.
 */
const Control = behavior(
  "AiAgentInputControl",
  { instance: Schema.String, active: Schema.Boolean, run: Schema.Number, prompt: Schema.String, exiting: Schema.String },
  ({ node, args, send }) => {
    let controller: AbortController | undefined
    let startedRun = 0
    const scheduled = new Set<number>()
    const timers = new Set<ReturnType<typeof setTimeout>>()

    const apply = (a: typeof args) => {
      for (const id of JSON.parse(a.exiting) as ReadonlyArray<number>) {
        if (scheduled.has(id)) continue
        scheduled.add(id)
        const timer = setTimeout(() => {
          timers.delete(timer)
          send(AiMessage.AttachmentRemoved({ id }) as never)
        }, 200)
        timers.add(timer)
      }
      if (!a.active) {
        controller?.abort()
        controller = undefined
        return
      }
      if (a.run === startedRun) return
      startedRun = a.run
      const ac = new AbortController()
      controller = ac
      const onEnhance = enhancers.get(a.instance) ?? mockEnhance
      const run = a.run
      onEnhance(a.prompt, ac.signal).then(
        (result) => {
          if (ac.signal.aborted) return
          send(AiMessage.EnhanceSucceeded({ run, html: escapeHtml(result), from: frameOf(node)?.offsetHeight ?? -1 }) as never)
        },
        () => {
          // Restore the untouched prompt if the call fails, and say so.
          if (ac.signal.aborted) return
          send(AiMessage.EnhanceFailed({ run }) as never)
        }
      )
    }

    apply(args)
    return Object.assign(
      () => {
        controller?.abort()
        timers.forEach(clearTimeout)
      },
      { update: apply }
    )
  },
  { restart: "update" }
)

/**
 * A button that has to read the page at the click, before the Model changes:
 * the Enhance / Revert pill and the notice's "Try again" send the field's
 * HTML and the frame's height, Stop only the height. The Enhance pill also
 * runs the 200 ms of its exit animation while `exiting`.
 */
const Measure = behavior(
  "AiAgentInputMeasure",
  { kind: Schema.Literals(["pill", "stop"]), exiting: Schema.Boolean },
  ({ node, args, send }) => {
    const onClick = () => {
      const from = frameOf(node)?.offsetHeight ?? -1
      send(
        (args.kind === "stop"
          ? AiMessage.StopPressed({ from })
          : AiMessage.PillPressed({ pre: editorOf(node)?.innerHTML ?? "", from })) as never
      )
    }
    node.addEventListener("click", onClick)
    const timer = args.exiting ? setTimeout(() => send(AiMessage.PillExited() as never), 200) : undefined
    return () => {
      node.removeEventListener("click", onClick)
      if (timer !== undefined) clearTimeout(timer)
    }
  }
)

/** The "+" button's wrapper: while the menu is open, a press outside it or Escape closes it. */
const MenuDismiss = behavior("AiAgentInputMenuDismiss", { open: Schema.Boolean }, ({ node, args, send }) => {
  if (!args.open) return
  const onDown = (e: PointerEvent) => {
    if (!node.contains(e.target as Node)) send(AiMessage.MenuClosed() as never)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") send(AiMessage.MenuClosed() as never)
  }
  document.addEventListener("pointerdown", onDown)
  document.addEventListener("keydown", onKey)
  return () => {
    document.removeEventListener("pointerdown", onDown)
    document.removeEventListener("keydown", onKey)
  }
})

/** "Add photos" / "Attach files": open the hidden file input for that kind. */
const OpenPicker = behavior("AiAgentInputOpenPicker", { kind: AttachmentKind }, ({ node, args, send }) => {
  const onClick = () => {
    const input = node.closest(`.${styles.wrap}`)?.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) return
    input.accept = args.kind === "image" ? "image/*" : ""
    input.value = ""
    input.dataset.kind = args.kind
    input.click()
    send(AiMessage.MenuClosed() as never)
  }
  node.addEventListener("click", onClick)
  return () => node.removeEventListener("click", onClick)
})

/** The hidden file input: chosen files become chips, then the field takes focus. */
const Files = behavior("AiAgentInputFiles", {}, ({ node, send }) => {
  const input = node as HTMLInputElement
  const onChange = () => {
    const files = Array.from(input.files ?? [])
    if (!files.length) return
    const fallback = ((input.dataset.kind as "image" | "file" | undefined) ?? "file") as "image" | "file"
    send(
      AiMessage.FilesAdded({
        fallback,
        files: files.map((f) => ({ name: f.name, image: f.type.startsWith("image/") }))
      }) as never
    )
    input.value = ""
    requestAnimationFrame(() => editorOf(node)?.focus())
  }
  input.addEventListener("change", onChange)
  return () => input.removeEventListener("change", onChange)
})

/**
 * The editable field. Holds the original's refs (the saved caret range, the
 * "/" token and its lock) and its DOM work; see the notes at the top of the
 * file. The Model sends it requests through args that count up: `pendingSeq`
 * (write this HTML into the field and animate the frame from `pendingFrom`),
 * `clearSeq` (empty the field), `insertSeq` (insert a skill pill).
 */
const Editor = behavior(
  "AiAgentInputEditor",
  {
    slashOpen: Schema.Boolean,
    slashQuery: Schema.String,
    pendingSeq: Schema.Number,
    pendingHtml: Schema.String,
    pendingFrom: Schema.Number,
    clearSeq: Schema.Number,
    insertSeq: Schema.Number,
    insertKind: Schema.String,
    insertId: Schema.String
  },
  ({ node: editor, args, send }) => {
    let savedRange: Range | null = null
    let slashToken: { node: Text; start: number; end: number } | null = null
    // The "/" palette's state as the editor sees it. The editor is where it
    // changes, so it keeps its own copy rather than waiting for a render.
    let slashOpen = args.slashOpen
    let slashQuery = args.slashQuery
    let slashKeyLock = false
    let appliedPending = 0
    let appliedClear = args.clearSeq
    let appliedInsert = args.insertSeq

    const message = (m: unknown) => send(m as never)

    // Focus the editor and drop the caret at the very end of its content.
    const focusEnd = () => {
      editor.focus()
      const range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
      savedRange = range.cloneRange()
    }

    const syncFromEditor = () => {
      message(AiMessage.Synced({ value: editor.textContent ?? "" }))
      markPills()
    }

    // Mark pills that sit at the very start (nothing but whitespace before them)
    // so CSS can drop their left margin — :first-child can't see text nodes.
    const markPills = () => {
      editor.querySelectorAll<HTMLElement>("." + CSS.escape(styles.skillPill)).forEach((pill) => {
        let atStart = true
        for (let n = pill.previousSibling; n; n = n.previousSibling) {
          if (n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() === "") continue
          atStart = false
          break
        }
        pill.toggleAttribute("data-start", atStart)
      })
    }

    // Remember the last caret position so the "+" menu can insert at it even
    // after the editor loses focus.
    const saveSelection = () => {
      const sel = window.getSelection()
      if (sel && sel.rangeCount && editor.contains(sel.anchorNode)) {
        savedRange = sel.getRangeAt(0).cloneRange()
      }
    }

    const closeSlash = () => {
      const was = slashOpen
      slashOpen = false
      slashQuery = ""
      slashToken = null
      if (was) message(AiMessage.SlashClosed())
    }

    // Build a skill pill node (contenteditable=false so it deletes as a unit).
    const buildPill = (id: string) => {
      const name = skillName(id)
      const el = document.createElement("span")
      el.className = styles.skillPill!
      el.setAttribute("contenteditable", "false")
      el.dataset.skill = id
      el.innerHTML =
        '<span class="' + styles.skillPillLabel + '">/' + escapeHtml(name) + "</span>" +
        '<button type="button" class="' + styles.skillPillX + '" data-remove="1" aria-label="Remove ' +
        escapeHtml(name) + '"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>'
      return el
    }

    // Replace `range` with a pill + trailing space, then park the caret after it.
    const insertPillOverRange = (range: Range, id: string) => {
      range.deleteContents()
      const pill = buildPill(id)
      range.insertNode(pill)
      const space = document.createTextNode(" ")
      pill.after(space)
      const after = document.createRange()
      after.setStartAfter(space)
      after.collapse(true)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(after)
      editor.focus()
      savedRange = after.cloneRange()
      syncFromEditor()
    }

    // Insert from the "+" menu: use the current/last caret, else append at end.
    const addSkillFromMenu = (id: string) => {
      const sel = window.getSelection()
      let range: Range | null = null
      if (sel && sel.rangeCount && editor.contains(sel.anchorNode)) {
        range = sel.getRangeAt(0).cloneRange()
      } else if (savedRange && editor.contains(savedRange.startContainer)) {
        range = savedRange.cloneRange()
      }
      if (!range) {
        range = document.createRange()
        range.selectNodeContents(editor)
        range.collapse(false)
      }
      insertPillOverRange(range, id)
    }

    // Insert from a "/" command: swallow the typed "/query" then drop the pill.
    const applySlash = (id: string) => {
      let range: Range | null = null
      const token = slashToken
      if (
        token &&
        token.node.isConnected &&
        editor.contains(token.node) &&
        token.end <= (token.node.textContent?.length ?? 0)
      ) {
        range = document.createRange()
        range.setStart(token.node, token.start)
        range.setEnd(token.node, token.end)
      } else {
        const sel = window.getSelection()
        if (sel && sel.rangeCount) {
          const caret = sel.getRangeAt(0)
          range = caret.cloneRange()
          const node = caret.startContainer
          if (node.nodeType === Node.TEXT_NODE && editor.contains(node)) {
            const before = (node.textContent ?? "").slice(0, caret.startOffset)
            const m = before.match(/\/([^\s/]*)$/)
            if (m) {
              range = document.createRange()
              range.setStart(node, caret.startOffset - m[0].length)
              range.setEnd(node, caret.startOffset)
            }
          }
        }
      }
      if (!range) {
        closeSlash()
        return
      }
      insertPillOverRange(range, id)
      closeSlash()
    }

    // Open the palette when the caret sits right after a "/" token. Returns
    // what the Model should show.
    const detectSlash = (): { readonly open: boolean; readonly query: string } => {
      const sel = window.getSelection()
      const closed = () => {
        closeSlash()
        return { open: false, query: "" }
      }
      if (!sel || !sel.rangeCount || !sel.isCollapsed) return closed()
      const range = sel.getRangeAt(0)
      const node = range.startContainer
      if (node.nodeType !== Node.TEXT_NODE || !editor.contains(node)) return closed()
      const before = (node.textContent ?? "").slice(0, range.startOffset)
      const m = before.match(/(?:^|\s)\/([^\s/]*)$/)
      if (!m) return closed()
      const q = m[1]!
      const slashStart = before.length - m[1]!.length - 1
      slashToken = { node: node as Text, start: slashStart, end: range.startOffset }
      slashQuery = q
      slashOpen = true
      return { open: true, query: q }
    }

    const onInput = () => {
      const slash = detectSlash()
      message(AiMessage.Edited({ value: editor.textContent ?? "", slashOpen: slash.open, slashQuery: slash.query }))
      markPills()
    }

    const handleSlashKey = (e: KeyboardEvent): boolean => {
      const results = slashResults(slashQuery)
      if (!slashOpen || !results.length) return false
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter" && e.key !== "Tab" && e.key !== "Escape") {
        return false
      }
      e.preventDefault()
      e.stopPropagation()
      if (slashKeyLock) return true
      slashKeyLock = true
      queueMicrotask(() => {
        slashKeyLock = false
      })
      if (e.key === "ArrowDown") {
        message(AiMessage.SlashMoved({ delta: 1 }))
        return true
      }
      if (e.key === "ArrowUp") {
        message(AiMessage.SlashMoved({ delta: -1 }))
        return true
      }
      if (e.key === "Enter" || e.key === "Tab") {
        // The Model knows which row is highlighted: it sends the pick back.
        message(AiMessage.SlashAccepted())
        return true
      }
      if (e.key === "Escape") {
        closeSlash()
        return true
      }
      return false
    }

    const send_ = () => {
      const hasText = (editor.textContent ?? "").trim().length > 0
      if (!hasText) return
      editor.innerHTML = ""
      closeSlash()
      message(AiMessage.Sent())
      requestAnimationFrame(() => editor.focus())
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (handleSlashKey(e)) return
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault()
        send_()
      }
    }

    const onWindowKey = (e: KeyboardEvent) => {
      handleSlashKey(e)
    }

    const onClick = (e: MouseEvent) => {
      const remove = (e.target as HTMLElement).closest("[data-remove]")
      if (remove) {
        e.preventDefault()
        const pill = remove.closest<HTMLElement>("[data-skill]")
        if (pill) {
          // the separator space we inserted right after the pill — drop it too
          // on removal so leftover spaces can't accumulate and shift the next
          // pill out of alignment.
          const sep = pill.nextSibling
          // collapse the pill's footprint (width + margins + padding) in sync with
          // the fade so following text slides in smoothly instead of snapping.
          const w = pill.getBoundingClientRect().width
          pill.style.maxWidth = `${w}px`
          pill.style.overflow = "hidden"
          pill.style.whiteSpace = "nowrap"
          void pill.offsetWidth
          pill.style.transition =
            "max-width 180ms cubic-bezier(0.22,1,0.36,1), margin 180ms cubic-bezier(0.22,1,0.36,1), padding 180ms cubic-bezier(0.22,1,0.36,1)"
          // leave the same soft way the enhance pill arrives, then drop the node
          pill.setAttribute("data-exit", "")
          pill.style.maxWidth = "0px"
          pill.style.marginLeft = "0px"
          pill.style.marginRight = "0px"
          pill.style.paddingLeft = "0px"
          pill.style.paddingRight = "0px"
          let done = false
          const finish = () => {
            if (done) return
            done = true
            if (sep && sep.nodeType === Node.TEXT_NODE && sep.textContent?.startsWith(" ")) {
              const rest = sep.textContent.slice(1)
              if (rest) sep.textContent = rest
              else sep.parentNode?.removeChild(sep)
            }
            pill.remove()
            syncFromEditor()
            editor.focus()
          }
          pill.addEventListener("animationend", finish, { once: true })
          setTimeout(finish, 220)
        }
        return
      }
      saveSelection()
    }

    // After an enhance/revert the editor is shown editable again: write the
    // pending HTML into it (enhanced text, or the restored original with pills),
    // then animate the frame from its previous height to the new one so the
    // input doesn't jump when the text changes its size.
    const applyPending = (html: string, from: number) => {
      editor.innerHTML = html
      syncFromEditor()
      requestAnimationFrame(focusEnd)

      const frame = editor.closest(`.${styles.wrap}`)?.querySelector<HTMLElement>(`.${styles.frame}`)
      if (!frame || from < 0) return
      const to = frame.offsetHeight
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      if (reduce || from === to) return
      frame.style.height = from + "px"
      frame.style.overflow = "hidden"
      void frame.offsetHeight // force reflow so the start height is committed
      frame.style.transition = "height 200ms cubic-bezier(0.22, 1, 0.36, 1)"
      frame.style.height = to + "px"
      let done = false
      const finish = () => {
        if (done) return
        done = true
        frame.style.transition = ""
        frame.style.height = ""
        frame.style.overflow = ""
        frame.removeEventListener("transitionend", finish)
      }
      frame.addEventListener("transitionend", finish)
      setTimeout(finish, 260)
    }

    const apply = (a: typeof args) => {
      if (a.pendingSeq !== appliedPending) {
        appliedPending = a.pendingSeq
        applyPending(a.pendingHtml, a.pendingFrom)
      }
      if (a.clearSeq !== appliedClear) {
        appliedClear = a.clearSeq
        editor.innerHTML = ""
        closeSlash()
        requestAnimationFrame(() => editor.focus())
      }
      if (a.insertSeq !== appliedInsert) {
        appliedInsert = a.insertSeq
        if (a.insertKind === "menu") addSkillFromMenu(a.insertId)
        else applySlash(a.insertId)
      }
    }

    editor.addEventListener("input", onInput)
    editor.addEventListener("keydown", onKeyDown)
    editor.addEventListener("keyup", saveSelection)
    editor.addEventListener("mouseup", saveSelection)
    editor.addEventListener("blur", saveSelection)
    editor.addEventListener("click", onClick)
    window.addEventListener("keydown", onWindowKey, true)

    if (args.pendingSeq !== 0) apply(args)

    return Object.assign(
      () => {
        editor.removeEventListener("input", onInput)
        editor.removeEventListener("keydown", onKeyDown)
        editor.removeEventListener("keyup", saveSelection)
        editor.removeEventListener("mouseup", saveSelection)
        editor.removeEventListener("blur", saveSelection)
        editor.removeEventListener("click", onClick)
        window.removeEventListener("keydown", onWindowKey, true)
      },
      { update: apply }
    )
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

const Model = Schema.Struct({
  /** Mirrors the editor's plain text (skill pills contribute their label). */
  value: Schema.String,
  phase: Phase,
  /** Says why the prompt is back to what the person wrote. [BD-1055] */
  notice: Notice,
  menuOpen: Schema.Boolean,
  skillsOpen: Schema.Boolean,
  hoveredModel: Schema.String,
  model: Schema.String,
  attachments: Schema.Array(Attachment),
  /** Ids of chips playing their exit animation before removal. */
  exitingAtt: Schema.Array(Schema.Number),
  nextId: Schema.Number,
  /** The Enhance pill stays mounted through a short exit. */
  pillMounted: Schema.Boolean,
  pillExiting: Schema.Boolean,
  slashOpen: Schema.Boolean,
  slashQuery: Schema.String,
  slashIndex: Schema.Number,
  slashKeyboard: Schema.Boolean,
  ignoreHover: Schema.Boolean,
  /** The field's HTML before an enhance, and the enhance request counter. */
  pre: Schema.String,
  run: Schema.Number,
  prompt: Schema.String,
  /** Requests to the editor mount. */
  pendingSeq: Schema.Number,
  pendingHtml: Schema.String,
  pendingFrom: Schema.Number,
  clearSeq: Schema.Number,
  insertSeq: Schema.Number,
  insertKind: Schema.String,
  insertId: Schema.String
})
type Model = typeof Model.Type

const hasTextIn = (m: Pick<Model, "value">) => m.value.trim().length > 0

/**
 * What the original's effect on `[showPill, enhancing, pillMounted]` does:
 * the pill mounts with the text, and leaves through a short exit, except
 * when handing over to the spinner.
 */
const settlePill = (m: Model): Partial<Model> => {
  const showPill = hasTextIn(m) && m.phase !== "enhancing"
  if (showPill) return m.pillMounted && !m.pillExiting ? {} : { pillMounted: true, pillExiting: false }
  if (!m.pillMounted) return {}
  if (m.phase === "enhancing") return { pillMounted: false, pillExiting: false }
  return m.pillExiting ? {} : { pillExiting: true }
}

const closedSlash = { slashOpen: false, slashQuery: "", slashIndex: 0, slashKeyboard: false, ignoreHover: false } as const

export const AiAgentInputComponent = Html.component({
  name: "AiAgentInput",
  props: Schema.Struct({ instance: Schema.String }),
  model: Model,
  message: AiMessage
}).make({
  init: () => ({
    value: "",
    phase: "idle" as Phase,
    notice: "none" as const,
    menuOpen: false,
    skillsOpen: false,
    hoveredModel: "",
    model: MODELS[0].id as string,
    attachments: [],
    exitingAtt: [],
    nextId: 1,
    pillMounted: false,
    pillExiting: false,
    ...closedSlash,
    pre: "",
    run: 0,
    prompt: "",
    pendingSeq: 0,
    pendingHtml: "",
    pendingFrom: -1,
    clearSeq: 0,
    insertSeq: 0,
    insertKind: "",
    insertId: ""
  }),
  update: {
    Edited: ($, { value, slashOpen, slashQuery }) => {
      const m = $.model
      const next: Partial<Model> = {
        value,
        notice: "none",
        ...(m.phase === "enhanced" ? { phase: "idle" as const } : {}),
        ...(slashOpen
          ? { slashOpen: true, slashQuery, ...(slashQuery !== m.slashQuery ? { slashIndex: 0 } : {}) }
          : closedSlash)
      }
      return $.evolve({ ...next, ...settlePill({ ...m, ...next }) })
    },
    Synced: ($, { value }) => $.evolve({ value, ...settlePill({ ...$.model, value }) }),
    SlashClosed: ($) => $.evolve({ ...closedSlash }),
    SlashMoved: ($, { delta }) => {
      const results = slashResults($.model.slashQuery)
      if (!results.length) return $.model
      return $.evolve({
        ignoreHover: true,
        slashKeyboard: true,
        slashIndex: ($.model.slashIndex + delta + results.length * 10) % results.length
      })
    },
    SlashAccepted: ($) => {
      const results = slashResults($.model.slashQuery)
      const pick = results[$.model.slashIndex] ?? results[0]
      if (!pick) return $.model
      return $.evolve({ insertSeq: $.model.insertSeq + 1, insertKind: "slash", insertId: pick.id })
    },
    SlashPicked: ($, { id }) =>
      $.evolve({ insertSeq: $.model.insertSeq + 1, insertKind: "slash", insertId: id }),
    // The original checks `ignoreHoverRef` in the handler and sets the index in state.
    SlashHovered: ($, { index }) =>
      $.model.ignoreHover ? $.model : $.run(PointerTask.make({ kind: "slashIndex", index, id: "" })),
    // It clears `ignoreHoverRef` in the handler and `slashKeyboard` in state.
    SlashMouseMoved: ($) => {
      const keyboardOff = PointerTask.make({ kind: "slashKeyboardOff", index: 0, id: "" })
      if ($.model.ignoreHover) {
        const cleared = $.evolve({ ignoreHover: false })
        return $.model.slashKeyboard ? cleared.run(keyboardOff) : cleared
      }
      return $.model.slashKeyboard ? $.run(keyboardOff) : $.model
    },
    Sent: ($) => {
      const next = { value: "", phase: "idle" as const, attachments: [], exitingAtt: [], ...closedSlash }
      return $.evolve({ ...next, ...settlePill({ ...$.model, ...next }) })
    },
    SendPressed: ($) => {
      const m = $.model
      if (!(hasTextIn(m) && m.phase !== "enhancing")) return m
      const next = { value: "", phase: "idle" as const, attachments: [], exitingAtt: [], ...closedSlash }
      return $.evolve({ ...next, clearSeq: m.clearSeq + 1, ...settlePill({ ...m, ...next }) })
    },
    MenuToggled: ($) =>
      $.model.menuOpen
        ? $.evolve({ menuOpen: false, skillsOpen: false, hoveredModel: "" })
        : $.evolve({ menuOpen: true }),
    MenuClosed: ($) => $.evolve({ menuOpen: false, skillsOpen: false, hoveredModel: "" }),
    SkillsOpened: ($) => $.run(PointerTask.make({ kind: "skillsOpen", index: 0, id: "" })),
    SkillsClosed: ($) => $.run(PointerTask.make({ kind: "skillsClose", index: 0, id: "" })),
    ModelHovered: ($, { id }) => $.run(PointerTask.make({ kind: "hoveredModel", index: 0, id })),
    PointerApplied: ($, { kind, index, id }) => {
      switch (kind) {
        case "slashIndex":
          return $.evolve({ slashIndex: index })
        case "slashKeyboardOff":
          return $.evolve({ slashKeyboard: false })
        case "skillsOpen":
          return $.evolve({ skillsOpen: true })
        case "skillsClose":
          return $.evolve({ skillsOpen: false })
        case "hoveredModel":
          return $.evolve({ hoveredModel: id })
      }
    },
    ModelPicked: ($, { id }) => $.evolve({ model: id, menuOpen: false, skillsOpen: false, hoveredModel: "" }),
    SkillPicked: ($, { id }) =>
      $.evolve({
        insertSeq: $.model.insertSeq + 1,
        insertKind: "menu",
        insertId: id,
        menuOpen: false,
        skillsOpen: false,
        hoveredModel: ""
      }),
    FilesAdded: ($, { fallback, files }) =>
      $.evolve({
        attachments: [
          ...$.model.attachments,
          ...files.map((f, i) => ({
            id: $.model.nextId + i,
            name: f.name,
            kind: f.image ? ("image" as const) : fallback
          }))
        ],
        nextId: $.model.nextId + files.length
      }),
    AttachmentRemoveRequested: ($, { id }) =>
      $.model.exitingAtt.includes(id) ? $.model : $.evolve({ exitingAtt: [...$.model.exitingAtt, id] }),
    AttachmentRemoved: ($, { id }) =>
      $.evolve({
        attachments: $.model.attachments.filter((a) => a.id !== id),
        exitingAtt: $.model.exitingAtt.filter((x) => x !== id)
      }),
    PillPressed: ($, { pre, from }) => {
      const m = $.model
      if (m.phase === "enhanced") {
        // revert
        const next = { phase: "idle" as const }
        return $.evolve({
          ...next,
          pendingSeq: m.pendingSeq + 1,
          pendingHtml: m.pre,
          pendingFrom: from,
          ...settlePill({ ...m, ...next })
        })
      }
      // runEnhance
      if (!hasTextIn(m) || m.phase === "enhancing") return m
      const next = { phase: "enhancing" as const }
      return $.evolve({
        ...next,
        pre,
        notice: "none",
        run: m.run + 1,
        prompt: m.value,
        ...settlePill({ ...m, ...next })
      })
    },
    StopPressed: ($, { from }) => {
      const m = $.model
      const next = { phase: "idle" as const }
      return $.evolve({
        ...next,
        notice: "stopped",
        pendingSeq: m.pendingSeq + 1,
        pendingHtml: m.pre,
        pendingFrom: from,
        ...settlePill({ ...m, ...next })
      })
    },
    PillExited: ($) => $.evolve({ pillMounted: false, pillExiting: false }),
    EnhanceSucceeded: ($, { run, html, from }) => {
      const m = $.model
      if (m.phase !== "enhancing" || m.run !== run) return m
      const next = { phase: "enhanced" as const }
      return $.evolve({
        ...next,
        pendingSeq: m.pendingSeq + 1,
        pendingHtml: html,
        pendingFrom: from,
        ...settlePill({ ...m, ...next })
      })
    },
    EnhanceFailed: ($, { run }) => {
      const m = $.model
      if (m.phase !== "enhancing" || m.run !== run) return m
      const next = { phase: "idle" as const }
      return $.evolve({
        ...next,
        notice: "failed",
        pendingSeq: m.pendingSeq + 1,
        pendingHtml: m.pre,
        pendingFrom: -1,
        ...settlePill({ ...m, ...next })
      })
    }
  },
  view: (h, model) => {
    const { instance } = h.props
    const enhancing = model.phase === "enhancing"
    const hasText = hasTextIn(model)
    const sendActive = hasText && !enhancing
    const results = slashResults(model.slashQuery)
    const icon = (i: Parameters<typeof Icon>[1], size: number, className?: string) =>
      Icon(h, i, { size, ...(className === undefined ? {} : { className }) })

    const attachments = model.attachments
    const chips =
      attachments.length > 0
        ? h.div.key("chips").attr("class", styles.chips).children(
          attachments.map((att) =>
            h.span
              .key(String(att.id))
              .attr("class", styles.chip)
              .attr("data-exit", model.exitingAtt.includes(att.id) ? "true" : undefined)
              .children(
                h.span.attr("class", styles.chipIcon).children(att.kind === "image" ? icon(ImageIcon, 13) : icon(Paperclip, 13)),
                h.span.attr("class", styles.chipName).children(att.name),
                h.button
                  .attr("type", "button")
                  .attr("class", styles.chipRemove)
                  .attr("aria-label", "Remove " + att.name)
                  .on("click", AiMessage.AttachmentRemoveRequested({ id: att.id }))
                  .children(icon(X, 11))
              )
          )
        )
        : null

    const editor = enhancing
      ? h.div.key("enhancing").attr("class", styles.enhancingText).attr("aria-live", "polite").children(model.value)
      : h.div
        .key("editor")
        .attr("class", styles.field)
        .attr("contenteditable", "true")
        .attr("role", "textbox")
        .attr("aria-multiline", "true")
        .attr("aria-label", "Ask AI Agent")
        .attr("data-empty", hasText ? undefined : "true")
        .attr("data-placeholder", "Ask AI Agent")
        .onMount(
          Editor({
            slashOpen: model.slashOpen,
            slashQuery: model.slashQuery,
            pendingSeq: model.pendingSeq,
            pendingHtml: model.pendingHtml,
            pendingFrom: model.pendingFrom,
            clearSeq: model.clearSeq,
            insertSeq: model.insertSeq,
            insertKind: model.insertKind,
            insertId: model.insertId
          })
        )

    const slashMenu =
      model.slashOpen && !enhancing
        ? h.div
          .key("slash")
          .attr("class", styles.slashMenu)
          .attr("role", "listbox")
          .attr("aria-label", "Skills")
          .attr("data-keyboard", model.slashKeyboard ? "true" : undefined)
          .on("pointermove", AiMessage.SlashMouseMoved())
          .children(
            h.div.attr("class", styles.slashLabel).children("Skills"),
            results.length
              ? results.map((sk, i) =>
                h.button
                  .key(sk.id)
                  .attr("type", "button")
                  .attr("role", "option")
                  .attr("aria-selected", i === model.slashIndex ? "true" : "false")
                  .attr("class", [styles.menuItem, i === model.slashIndex && styles.menuItemActive].filter(Boolean).join(" "))
                  .on("mousedown", () => undefined, { preventDefault: true })
                  .on("pointerenter", AiMessage.SlashHovered({ index: i }))
                  .on("click", AiMessage.SlashPicked({ id: sk.id }))
                  .children(h.span.attr("class", styles.menuName).children(sk.name))
              )
              : h.div.attr("class", styles.slashEmpty).children("No matching skills")
          )
        : null

    const menuItemIcon = (node: any) => h.span.attr("class", styles.menuIcon).children(node)

    const plusMenu = model.menuOpen
      ? h.div
        .key("menu")
        .attr("class", styles.menu)
        .attr("role", "menu")
        .children(
          h.button
            .key("photos")
            .attr("type", "button")
            .attr("role", "menuitem")
            .attr("class", styles.menuItem)
            .onMount(OpenPicker({ kind: "image" }))
            .children(menuItemIcon(icon(ImageIcon, 14)), h.span.attr("class", styles.menuName).children("Add photos")),
          h.button
            .key("files")
            .attr("type", "button")
            .attr("role", "menuitem")
            .attr("class", styles.menuItem)
            .onMount(OpenPicker({ kind: "file" }))
            .children(menuItemIcon(icon(Paperclip, 14)), h.span.attr("class", styles.menuName).children("Attach files")),
          h.div.key("divider-1").attr("class", styles.menuDivider),
          h.div
            .key("skills")
            .attr("class", styles.menuSub)
            .on("pointerenter", AiMessage.SkillsOpened())
            .on("pointerleave", AiMessage.SkillsClosed())
            .children(
              h.button
                .attr("type", "button")
                .attr("role", "menuitem")
                .attr("class", styles.menuItem)
                .attr("aria-haspopup", "menu")
                .attr("aria-expanded", model.skillsOpen ? "true" : "false")
                .on("click", AiMessage.SkillsOpened())
                .children(
                  menuItemIcon(icon(BookOpen, 14)),
                  h.span.attr("class", styles.menuName).children("Skills"),
                  h.span.attr("class", styles.menuChevron).children(icon(ChevronRight, 14))
                ),
              model.skillsOpen
                ? h.div
                  .key("flyout")
                  .attr("class", styles.menuFlyout)
                  .attr("role", "menu")
                  .children(
                    SKILLS.map((sk) =>
                      h.button
                        .key(sk.id)
                        .attr("type", "button")
                        .attr("role", "menuitem")
                        .attr("class", styles.menuItem)
                        .on("click", AiMessage.SkillPicked({ id: sk.id }))
                        .children(h.span.attr("class", styles.menuName).children(sk.name))
                    )
                  )
                : null
            ),
          h.div.key("divider-2").attr("class", styles.menuDivider),
          h.div.key("label").attr("class", styles.menuLabel).children("Model"),
          MODELS.map((m) =>
            h.div
              .key(m.id)
              .attr("class", styles.menuSub)
              .on("pointerenter", AiMessage.ModelHovered({ id: m.id }))
              .on("pointerleave", AiMessage.ModelHovered({ id: "" }))
              .children(
                h.button
                  .attr("type", "button")
                  .attr("role", "menuitemradio")
                  .attr("aria-checked", model.model === m.id ? "true" : "false")
                  .attr("class", styles.menuItem)
                  .on("click", AiMessage.ModelPicked({ id: m.id }))
                  .children(
                    h.span.attr("class", styles.menuBrand).children(ModelIcon(h, m.id)),
                    h.span.attr("class", styles.menuName).children(m.name),
                    model.model === m.id ? h.span.attr("class", styles.menuCheck).children(icon(Check, 14)) : null
                  ),
                model.hoveredModel === m.id
                  ? h.div
                    .key("popover")
                    .attr("class", styles.menuPopover)
                    .attr("role", "tooltip")
                    .children(
                      h.div.attr("class", styles.popoverTitle).children(m.name),
                      h.p.attr("class", styles.popoverDesc).children(m.desc),
                      h.div.attr("class", styles.popoverMeta).children(m.context)
                    )
                  : null
              )
          )
        )
      : null

    const right = h.div.attr("class", styles.right).children(
      enhancing
        ? [
          h.span
            .key("spinner")
            .attr("class", [styles.iconBtn, styles.spinnerBtn].join(" "))
            .attr("aria-label", "Enhancing prompt")
            .children(icon(Loader2, 14, styles.spinner)),
          h.button
            .key("stop")
            .attr("type", "button")
            .attr("class", styles.pill)
            .onMount(Measure({ kind: "stop", exiting: false }))
            .children("Stop")
        ]
        : model.pillMounted
        ? h.button
          .key("pill")
          .attr("type", "button")
          .attr("class", [styles.pill, model.pillExiting && styles.pillExit].filter(Boolean).join(" "))
          .onMount(Measure({ kind: "pill", exiting: model.pillExiting }))
          .children(model.phase === "enhanced" ? "Revert" : "Enhance Prompt")
        : null,
      h.button
        .key("send")
        .attr("type", "button")
        .attr("class", [styles.iconBtn, styles.send, sendActive && styles.sendActive].filter(Boolean).join(" "))
        .attr("aria-label", "Send")
        .attr("disabled", sendActive ? undefined : "")
        .on("click", AiMessage.SendPressed())
        .children(icon(ArrowUp, 14))
    )

    return h.div
      .attr("class", styles.wrap)
      .onMount(
        Control({
          instance,
          active: enhancing,
          run: model.run,
          prompt: model.prompt,
          exiting: JSON.stringify(model.exitingAtt)
        })
      )
      .children(
        h.input.key("file").attr("type", "file").attr("multiple", "").attr("hidden", "").onMount(Files({})),
        h.div
          .key("frame")
          .attr("class", styles.frame)
          .attr("data-enhancing", enhancing ? "true" : undefined)
          .children(
            chips,
            h.div.attr("class", styles.editorWrap).children(editor, slashMenu),
            h.div.attr("class", styles.row).children(
              h.div
                .attr("class", styles.plusWrap)
                .onMount(MenuDismiss({ open: model.menuOpen }))
                .children(
                  h.button
                    .attr("type", "button")
                    .attr("class", [styles.iconBtn, styles.plus].join(" "))
                    .attr("data-open", model.menuOpen ? "true" : undefined)
                    .attr("aria-label", "Add attachment or switch model")
                    .attr("aria-expanded", model.menuOpen ? "true" : "false")
                    .on("click", AiMessage.MenuToggled())
                    .children(h.span.attr("class", styles.plusIcon).children(icon(Plus, 14))),
                  plusMenu
                ),
              right
            )
          ),
        model.notice === "none"
          ? null
          : h.div
            .key("notice")
            .attr("class", styles.notice)
            .attr("role", model.notice === "failed" ? "alert" : "status")
            .children(
              h.span.children(
                model.notice === "failed"
                  ? "The prompt could not be enhanced. Your prompt is unchanged."
                  : "Stopped. Your prompt is unchanged."
              ),
              model.notice === "failed"
                ? h.button
                  .attr("type", "button")
                  .attr("class", styles.noticeAction)
                  .onMount(Measure({ kind: "pill", exiting: false }))
                  .children("Try again")
                : null
            )
      )
  }
})

export interface AiAgentInputOptions {
  readonly key?: string | undefined
  /**
   * Turns a raw prompt into an improved one. Resolve to the new prompt and
   * honour the signal so an in-flight call can be cancelled.
   */
  readonly onEnhance?: ((prompt: string, signal?: AbortSignal) => Promise<string>) | undefined
}

/** The prompt input. `key` must be unique on the page. */
const AiAgentInput = <M>(h: Html.H<M>, options: AiAgentInputOptions = {}) => {
  const key = h.id("ai-agent-input", options.key)
  if (options.onEnhance === undefined) enhancers.delete(key)
  else enhancers.set(key, options.onEnhance)
  return AiAgentInputComponent(h, { key, props: { instance: key } })
}

export { AiAgentInput, AiAgentInput as PromptInput }
