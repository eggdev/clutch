// Assistant chat: ask the clinic assistant a question, watch the reply stream
// in, then edit, retry, rate or stop it. There is no model: every reply is
// canned sample text, shown word by word from an Effect Stream spaced by a
// Schedule (see _ai-kit). Stop and Escape switch the mount to an empty stream,
// which interrupts the fiber that was spacing the words.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu"
import { Textarea } from "@/components/ui/textarea"
import { ChevronDown, Icon, Pencil, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { makeStreamer, RotateCwIcon, SparklesIcon } from "./_ai-kit"
import {
  AssistantDisc,
  type Block,
  FIELD,
  IconAction,
  type Model,
  MODELS,
  modelOf,
  plainText,
  renderBlocks,
  SendButton,
  type Source,
  SourceStrip,
  SURFACE,
  Thought,
  totalUnits
} from "./_ai-chat-kit"
import { CopyButton } from "./_devtools"
import { MessageSquareIcon, StickToBottom, ThumbsDownIcon, ThumbsUpIcon } from "./_support"

// ----- Sample replies ---------------------------------------------------------------

interface Reply {
  readonly seconds: number
  readonly thought: string
  readonly strip: string
  readonly sources: ReadonlyArray<Source>
  readonly blocks: ReadonlyArray<Block>
}

const src = (
  n: number,
  title: string,
  where: string,
  colors: { readonly tile: string; readonly dot: string; readonly disc: string },
  initial: string
): Source => ({ n, title, where, note: "", initial, ...colors })

const BLUE = { tile: "bg-blue-500/25 text-blue-300", dot: "bg-blue-400", disc: "bg-blue-400 text-background" }
const GREEN = { tile: "bg-emerald-500/25 text-emerald-300", dot: "bg-green-400", disc: "bg-green-400 text-background" }
const ORANGE = { tile: "bg-orange-500/25 text-orange-300", dot: "bg-orange-400", disc: "bg-orange-400 text-background" }

const REPLIES: ReadonlyArray<Reply> = [
  {
    seconds: 4,
    thought:
      "The person wants fewer Monday no-shows at Harbour Street. I should check the reminder settings and last month's no-show list before suggesting changes.",
    strip: "Read clinic records",
    sources: [
      src(1, "Reminder settings", "Harbour Street, Settings", BLUE, "R"),
      src(2, "No-shows in October", "Reports, Visits", GREEN, "N"),
      src(3, "Room schedule", "Harbour Street, Rooms", ORANGE, "R")
    ],
    blocks: [
      {
        kind: "p",
        runs: [
          "Most Monday no-shows at Harbour Street are early slots booked more than two weeks ahead",
          { cite: 1 },
          ". Patients forget them over the weekend",
          { cite: 2 },
          "."
        ]
      },
      {
        kind: "ol",
        items: [
          ["Turn on a second reminder 24 hours before each visit in the", { code: "Reminders" }, "settings", { cite: 1 }, "."],
          ["Ask patients to confirm by text. Unconfirmed slots return to the waitlist at 6 pm on Sunday."],
          ["Move the 8:00 physio block to Room 2, which opens earlier", { cite: 3 }, "."]
        ]
      },
      { kind: "p", runs: ["In October these three changes would have touched 31 of the 44 missed visits", { cite: 2 }, "."] }
    ]
  },
  {
    seconds: 2,
    thought: "The person wants a short message for a patient whose visit moved. I should look up the booking, then keep the message to three lines.",
    strip: "Looked up the booking",
    sources: [src(1, "Booking, Thursday 10:15", "Harbour Street, Bookings", BLUE, "B"), src(2, "Dr. Osei's calendar", "Harbour Street, Calendar", GREEN, "C")],
    blocks: [
      { kind: "p", runs: ["Here is a message you can send to the patient", { cite: 1 }, ":"] },
      {
        kind: "code",
        label: "Text message",
        lines: [
          "Hi Priya, Dr. Osei is running late on Thursday,",
          "so we moved your visit to 10:40 in Room 3.",
          "Reply 1 to keep it or 2 to pick another time."
        ]
      },
      { kind: "p", runs: ["Dr. Osei has two free slots on Friday morning if the patient prefers another day", { cite: 2 }, "."] }
    ]
  },
  {
    seconds: 3,
    thought: "The person wants to know which rooms are free this week. I should read the room calendar and report the gaps by day.",
    strip: "Checked the room calendar",
    sources: [src(1, "Room calendar, this week", "Harbour Street, Rooms", BLUE, "R"), src(2, "Standing room holds", "Harbour Street, Settings", ORANGE, "S")],
    blocks: [
      { kind: "p", runs: ["Three rooms sit empty on Wednesday afternoons", { cite: 1 }, ":"] },
      {
        kind: "ol",
        items: [
          ["Room 2 is free from 13:00 to 17:30", { cite: 1 }, "."],
          ["Room 4 is free all afternoon", { cite: 1 }, "."],
          ["The family suite is booked only at 16:00", { cite: 1 }, "."]
        ]
      },
      { kind: "p", runs: ["Room 3 stays held for physiotherapy every Wednesday", { cite: 2 }, "."] }
    ]
  }
]

/** Words the first sample chats hold. Replies pick the next sample when a new question arrives. */
const replyFor = (question: string, asked: number): number => {
  const q = question.toLowerCase()
  if (/late|text|message|sms/.test(q)) return 1
  if (/room|free|empty|space/.test(q)) return 2
  if (/no-?show|monday|remind|miss/.test(q)) return 0
  return asked % REPLIES.length
}

/** Ticks of "Thinking" before the first word arrives. */
const LEAD = 14
const WORD_MS = 42

const unitsOf = (reply: number) => totalUnits(REPLIES[reply]!.blocks)

// ----- Model -------------------------------------------------------------------------

const Turn = Schema.Struct({
  id: Schema.Number,
  q: Schema.String,
  reply: Schema.Number,
  /** Units of the reply on screen; -1 once it is all there. */
  shown: Schema.Number,
  rating: Schema.Literals(["", "up", "down"]),
  thought: Schema.Boolean,
  sources: Schema.Boolean,
  lit: Schema.Number,
  stopped: Schema.Boolean
})
type TurnT = typeof Turn.Type

const Chat = Schema.Struct({ id: Schema.String, title: Schema.String, turns: Schema.Array(Turn) })
type ChatT = typeof Chat.Type

const done = (id: number, q: string, reply: number): TurnT => ({
  id,
  q,
  reply,
  shown: -1,
  rating: "",
  thought: false,
  sources: false,
  lit: 0,
  stopped: false
})

const initialChats = (): ReadonlyArray<ChatT> => [
  { id: "no-shows", title: "Monday no-shows", turns: [done(1, "How do we cut Monday no-shows at Harbour Street?", 0)] },
  { id: "running-late", title: "Running late message", turns: [done(2, "Write a running-late text for Dr. Osei's patients.", 1)] },
  { id: "rooms", title: "Room use this week", turns: [done(3, "Which rooms sit empty on Wednesday afternoons?", 2)] }
]

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Submitted: {},
  Stopped: {},
  Tick: { n: Schema.Number },
  Retried: { turn: Schema.Number },
  Rated: { turn: Schema.Number, rating: Schema.Literals(["up", "down"]) },
  ToggledThought: { turn: Schema.Number },
  ToggledSources: { turn: Schema.Number },
  Cited: { turn: Schema.Number, n: Schema.Number },
  EditStarted: { turn: Schema.Number },
  EditTyped: { value: Schema.String },
  EditCancelled: {},
  EditSent: {},
  PickedChat: { id: Schema.String },
  NewChat: {},
  PickedModel: { id: Schema.String }
})

const Streamer = makeStreamer("AiChatStreamer", (n) => Message.Tick({ n }))

export const AiChat = Html.component({
  name: "AiChatBlock",
  model: Schema.Struct({
    chats: Schema.Array(Chat),
    active: Schema.Number,
    draft: Schema.String,
    editing: Schema.NullOr(Schema.Struct({ turn: Schema.Number, text: Schema.String })),
    /** The reply on its way: which turn, which run, how many ticks have arrived. */
    live: Schema.NullOr(Schema.Struct({ turn: Schema.Number, run: Schema.Number, tick: Schema.Number })),
    run: Schema.Number,
    nextId: Schema.Number,
    modelId: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    chats: initialChats(),
    active: 0,
    draft: "",
    editing: null,
    live: null,
    run: 0,
    nextId: 10,
    modelId: "juniper-3"
  }),
  update: {
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Submitted: ($) => {
      const m = $.model
      const text = m.draft.trim()
      if (text === "" || m.live !== null) return m
      return start($, m, m.active, text)
    },
    Stopped: ($) => {
      const m = $.model
      if (m.live === null) return m.editing === null ? m : $.evolve({ editing: null })
      return stop($, m)
    },
    Tick: ($, { n }) => {
      const m = $.model
      if (m.live === null) return m
      const total = LEAD + unitsOf(findTurn(m, m.live.turn)?.reply ?? 0)
      if (n >= total) {
        return $.evolve({ chats: mapTurn(m.chats, m.live.turn, (t) => ({ ...t, shown: -1 })), live: null })
      }
      return $.evolve({ live: { ...m.live, tick: n } })
    },
    Retried: ($, { turn }) => {
      const m = $.model
      if (m.live !== null) return m
      const t = findTurn(m, turn)
      if (t === undefined) return m
      const run = m.run + 1
      return $.evolve({
        chats: mapTurn(m.chats, turn, (x) => ({ ...x, shown: 0, rating: "" as const, stopped: false, thought: false, sources: false, lit: 0 })),
        live: { turn, run, tick: 0 },
        run
      })
    },
    Rated: ($, { turn, rating }) =>
      $.evolve({ chats: mapTurn($.model.chats, turn, (t) => ({ ...t, rating: t.rating === rating ? ("" as const) : rating })) }),
    ToggledThought: ($, { turn }) => $.evolve({ chats: mapTurn($.model.chats, turn, (t) => ({ ...t, thought: !t.thought })) }),
    ToggledSources: ($, { turn }) =>
      $.evolve({ chats: mapTurn($.model.chats, turn, (t) => ({ ...t, sources: !t.sources, lit: t.sources ? 0 : t.lit })) }),
    Cited: ($, { turn, n }) => $.evolve({ chats: mapTurn($.model.chats, turn, (t) => ({ ...t, sources: true, lit: n })) }),
    EditStarted: ($, { turn }) => {
      const m = $.model
      if (m.live !== null) return m
      const t = findTurn(m, turn)
      return t === undefined ? m : $.evolve({ editing: { turn, text: t.q } })
    },
    EditTyped: ($, { value }) => ($.model.editing === null ? $.model : $.evolve({ editing: { ...$.model.editing, text: value } })),
    EditCancelled: ($) => $.evolve({ editing: null }),
    EditSent: ($) => {
      const m = $.model
      if (m.editing === null || m.live !== null) return m
      const text = m.editing.text.trim()
      if (text === "") return m
      const chat = m.chats[m.active]!
      const at = chat.turns.findIndex((t) => t.id === m.editing!.turn)
      if (at < 0) return m
      // Editing a message drops everything after it and asks again.
      const kept = chat.turns.slice(0, at)
      const next = { ...chat, turns: kept }
      const chats = m.chats.map((c, i) => (i === m.active ? next : c))
      return start($, { ...m, chats, editing: null }, m.active, text)
    },
    PickedChat: ($, { id }) => {
      const m = $.model
      const at = m.chats.findIndex((c) => c.id === id)
      if (at < 0 || at === m.active) return m
      const stopped = m.live === null ? m : stopModel(m)
      return $.evolve({ ...stopped, active: at, editing: null, draft: "" })
    },
    NewChat: ($) => {
      const m = $.model
      const stopped = m.live === null ? m : stopModel(m)
      const id = `chat-${m.nextId}`
      return $.evolve({
        ...stopped,
        chats: [...stopped.chats, { id, title: "New chat", turns: [] }],
        active: stopped.chats.length,
        nextId: m.nextId + 1,
        editing: null,
        draft: ""
      })
    },
    PickedModel: ($, { id }) => $.evolve({ modelId: id })
  },
  view: (h, model) => {
    const chat = model.chats[model.active]!
    const busy = model.live !== null
    const model_ = modelOf(model.modelId)
    const liveTurn = model.live === null ? undefined : findTurn(model, model.live.turn)
    const total = liveTurn === undefined ? 0 : LEAD + unitsOf(liveTurn.reply)

    const header = h.header
      .attr("class", "flex h-[50px] shrink-0 items-center justify-between border-b border-border px-5")
      .children(
        DropdownMenu(h, {
          key: "ai-chat-chats",
          align: "start",
          className: "w-[240px]",
          trigger: h.button
            .attr("type", "button")
            .attr(
              "class",
              "-ml-2 inline-flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-secondary"
            )
            .children(
              Icon(h, MessageSquareIcon, { className: "size-4 text-muted-foreground" }),
              chat.title,
              h.span.attr("class", "sr-only").children(", switch chat"),
              Icon(h, ChevronDown, { className: "size-3.5 text-muted-foreground" })
            ),
          nodes: [
            DropdownMenuLabel({}, "Your chats"),
            DropdownMenuRadioGroup(
              { value: chat.id, onValueChange: (id: string) => Message.PickedChat({ id }) },
              ...model.chats.map((c) => DropdownMenuRadioItem({ value: c.id, label: c.title }, c.title))
            )
          ]
        }),
        h.div.attr("class", "flex items-center gap-2").children(
          DropdownMenu(h, {
            key: "ai-chat-model",
            align: "end",
            className: "w-[256px]",
            trigger: h.button
              .attr("type", "button")
              .attr("aria-label", `Model: ${model_.name}`)
              .attr(
                "class",
                "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-secondary"
              )
              .children(
                h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", model_.dot)),
                h.span.attr("class", "font-semibold").children(model_.name),
                Icon(h, ChevronDown, { className: "size-3.5 text-muted-foreground" })
              ),
            nodes: [
              DropdownMenuLabel({}, "Model"),
              DropdownMenuRadioGroup(
                { value: model.modelId, onValueChange: (id: string) => Message.PickedModel({ id }) },
                ...MODELS.map((mo) =>
                  DropdownMenuRadioItem(
                    { value: mo.id, label: mo.name, className: "items-start" },
                    h.span.attr("class", "flex flex-col gap-0.5").children(
                      h.span.children(mo.name),
                      h.span.attr("class", "text-xs font-normal text-muted-foreground").children(mo.blurb)
                    )
                  )
                )
              )
            ]
          }),
          Button(h, { variant: "ghost", size: "icon" })
            .attr("aria-label", "New chat")
            .on("click", Message.NewChat())
            .children(Icon(h, Plus, { className: "size-4" }))
        )
      )

    const turnView = (t: TurnT) => {
      const reply = REPLIES[t.reply]!
      const isLive = model.live !== null && model.live.turn === t.id
      const tick = isLive ? model.live!.tick : 0
      const thinking = isLive && tick <= LEAD
      const units = unitsOf(t.reply)
      const count = isLive ? Math.max(0, tick - LEAD) : t.shown < 0 ? units : t.shown
      const complete = !isLive && (t.shown < 0 || t.shown >= units)
      const editingThis = model.editing !== null && model.editing.turn === t.id
      const text = plainText(reply.blocks)
      return h.div
        .key(`turn-${t.id}`)
        .attr("class", "flex flex-col gap-5")
        .children(
          // The question.
          editingThis
            ? h.form
                .attr("class", "flex flex-col items-end gap-2")
                .on("submit", Message.EditSent(), { preventDefault: true })
                .children(
                  Textarea(h, { className: cn(FIELD, "min-h-[72px] border-primary/60 text-sm") })
                    .attr("aria-label", "Edit your message")
                    .attr("data-autofocus", "")
                    .value(model.editing!.text)
                    .on("input", ({ value }: { readonly value: string }) => Message.EditTyped({ value }))
                    .on(
                      "keydown",
                      (e: { readonly key: string; readonly shift: boolean; readonly composing: boolean }) =>
                        e.key === "Escape" ? Message.EditCancelled() : e.key === "Enter" && !e.shift && !e.composing ? Message.EditSent() : undefined,
                      { preventDefault: true }
                    ),
                  h.div.attr("class", "flex items-center gap-2").children(
                    Button(h, { variant: "ghost", size: "sm" }).attr("type", "button").class("text-sm font-semibold text-foreground").on("click", Message.EditCancelled()).children("Cancel"),
                    Button(h, { size: "sm" }).attr("type", "submit").class("text-sm font-semibold").attr("disabled", model.editing!.text.trim() === "" ? "" : undefined).children("Send")
                  )
                )
            : h.div
                .attr("class", "group/q flex items-center justify-end gap-1.5")
                .children(
                  h.button
                    .attr("type", "button")
                    .attr("aria-label", "Edit message")
                    .attr("title", "Edit message")
                    .attr("disabled", busy ? "" : undefined)
                    .attr(
                      "class",
                      "inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-secondary hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring disabled:hidden group-hover/q:opacity-100"
                    )
                    .on("click", Message.EditStarted({ turn: t.id }))
                    .children(Icon(h, Pencil, { className: "size-3.5" })),
                  h.p.attr("class", "max-w-[85%] rounded-2xl rounded-tr-md bg-primary px-3.5 py-2 text-sm text-primary-foreground").children(t.q)
                ),
          // The reply.
          h.div
            .attr("class", "flex gap-3")
            .children(
              AssistantDisc(h, SparklesIcon),
              h.div
                .attr("class", "flex min-w-0 flex-1 flex-col gap-3")
                .children(
                  Thought(h, {
                    key: `ai-chat-thought-${t.id}`,
                    label: thinking ? "Thinking" : `Thought for ${reply.seconds} s`,
                    open: t.thought,
                    pending: thinking,
                    onToggle: Message.ToggledThought({ turn: t.id }),
                    text: reply.thought
                  }),
                  thinking
                    ? ""
                    : SourceStrip(h, {
                        key: `ai-chat-sources-${t.id}`,
                        label: reply.strip,
                        sources: reply.sources,
                        open: t.sources,
                        lit: t.lit,
                        variant: "chat",
                        onToggle: Message.ToggledSources({ turn: t.id })
                      }),
                  thinking
                    ? ""
                    : h.div
                        .attr("class", "flex flex-col gap-3 text-foreground")
                        .attr("aria-live", "off")
                        .children(
                          ...(renderBlocks(h, reply.blocks, {
                            key: `ai-chat-reply-${t.id}`,
                            count,
                            caret: isLive,
                            sources: reply.sources,
                            onCite: (n) => Message.Cited({ turn: t.id, n })
                          }) as Array<any>)
                        ),
                  complete || (!isLive && t.stopped)
                    ? h.div
                        .attr("class", "-ml-1.5 flex items-center gap-0.5")
                        .children(
                          CopyButton(h, { key: `ai-chat-copy-${t.id}`, value: text, label: "Copy reply", className: "size-7 h-7 w-7" }),
                          IconAction(h, { key: `retry-${t.id}`, label: "Retry", icon: RotateCwIcon, onPress: Message.Retried({ turn: t.id }), disabled: busy }),
                          IconAction(h, { key: `up-${t.id}`, label: "Good reply", icon: ThumbsUpIcon, pressed: t.rating === "up", onPress: Message.Rated({ turn: t.id, rating: "up" }) }),
                          IconAction(h, { key: `down-${t.id}`, label: "Poor reply", icon: ThumbsDownIcon, pressed: t.rating === "down", onPress: Message.Rated({ turn: t.id, rating: "down" }) }),
                          t.stopped ? h.span.attr("class", "ml-2 text-xs text-muted-foreground").children("Stopped") : ""
                        )
                    : ""
                )
            )
        )
    }

    const empty = h.div
      .attr("class", "flex min-h-[260px] flex-col items-center justify-center gap-2 text-center")
      .children(
        h.span.attr("aria-hidden", "true").attr("class", "inline-flex size-9 items-center justify-center rounded-full bg-success/15 text-success").children(Icon(h, SparklesIcon, { className: "size-4" })),
        h.p.attr("class", "text-sm font-semibold").children("Ask Fern about bookings, rooms or patients"),
        h.p.attr("class", "text-sm text-muted-foreground").children("Replies are sample text, written for this demo.")
      )

    return h.section
      .attr("class", cn(SURFACE, "flex h-[641px] flex-col bg-card"))
      .attr("aria-label", "Assistant chat")
      .onMount(Streamer({ run: model.live?.run ?? model.run, on: busy, total, ms: WORD_MS }))
      .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" && busy ? Message.Stopped() : undefined), { preventDefault: false })
      .children(
        header,
        h.div
          .attr("class", "min-h-0 flex-1 overflow-y-auto")
          .attr("role", "log")
          .attr("aria-label", `${chat.title}, conversation`)
          .attr("tabindex", "0")
          .onMount(StickToBottom({ count: chat.turns.length * 1000 + Math.floor((model.live?.tick ?? 0) / 8) + (model.editing === null ? 0 : 1) }))
          .children(
            h.div
              .attr("class", "mx-auto flex w-[640px] max-w-full flex-col gap-5 px-1 py-5")
              .children(...(chat.turns.length === 0 ? [empty] : chat.turns.map((t) => turnView(t))) as Array<any>)
          ),
        h.form
          .attr("class", "mx-auto flex w-[640px] max-w-full shrink-0 flex-col items-end gap-2 px-1 pb-4 pt-2")
          .on("submit", Message.Submitted(), { preventDefault: true })
          .children(
            Textarea(h, { className: cn(FIELD, "h-10 py-2 text-[15px] leading-6") })
              .attr("aria-label", "Message Fern")
              .attr("placeholder", "Ask about bookings, rooms or patients")
              .attr("rows", "1")
              .value(model.draft)
              .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
              .on(
                "keydown",
                (e: { readonly key: string; readonly shift: boolean; readonly composing: boolean }) =>
                  e.key === "Escape" && busy ? Message.Stopped() : e.key === "Enter" && !e.shift && !e.composing && !busy && model.draft.trim() !== "" ? Message.Submitted() : e.key === "Enter" && !e.shift && !e.composing ? Message.Typed({ value: model.draft }) : undefined,
                { preventDefault: true }
              ),
            SendButton(h, {
              key: "ai-chat-send",
              label: "Send",
              busy,
              disabled: model.draft.trim() === "",
              onSend: Message.Submitted(),
              onStop: Message.Stopped()
            }),
            h.p
              .attr("role", "status")
              .attr("class", "sr-only")
              .children(thinkingStatus(model, liveTurn))
          )
      )
  }
})

// ----- Helpers -----------------------------------------------------------------------

const findTurn = (m: { readonly chats: ReadonlyArray<ChatT> }, id: number): TurnT | undefined => {
  for (const c of m.chats) for (const t of c.turns) if (t.id === id) return t
  return undefined
}

const mapTurn = (chats: ReadonlyArray<ChatT>, id: number, f: (t: TurnT) => TurnT): ReadonlyArray<ChatT> =>
  chats.map((c) => (c.turns.some((t) => t.id === id) ? { ...c, turns: c.turns.map((t) => (t.id === id ? f(t) : t)) } : c))

type ModelT = {
  readonly chats: ReadonlyArray<ChatT>
  readonly active: number
  readonly draft: string
  readonly editing: { readonly turn: number; readonly text: string } | null
  readonly live: { readonly turn: number; readonly run: number; readonly tick: number } | null
  readonly run: number
  readonly nextId: number
  readonly modelId: string
}

/** Stop the reply on its way and keep the words that have arrived. */
const stopModel = (m: ModelT): ModelT => {
  if (m.live === null) return m
  const live = m.live
  const shown = Math.max(0, live.tick - LEAD)
  return { ...m, live: null, chats: mapTurn(m.chats, live.turn, (t) => ({ ...t, shown, stopped: true })) }
}

const stop = ($: { readonly evolve: (patch: any) => any }, m: ModelT) => {
  const next = stopModel(m)
  return $.evolve({ live: null, chats: next.chats })
}

/** Add a question to a chat and start its reply. */
const start = ($: { readonly evolve: (patch: any) => any }, m: ModelT, chatIndex: number, text: string) => {
  const chat = m.chats[chatIndex]!
  const id = m.nextId
  const asked = chat.turns.length + m.chats.reduce((n, c) => n + c.turns.length, 0)
  const turn: TurnT = { ...done(id, text, replyFor(text, asked)), shown: 0 }
  const title = chat.turns.length === 0 ? text.replace(/[?.!]+$/, "").slice(0, 28) : chat.title
  const chats = m.chats.map((c, i) => (i === chatIndex ? { ...c, title, turns: [...c.turns, turn] } : c))
  const run = m.run + 1
  return $.evolve({ chats, draft: "", live: { turn: id, run, tick: 0 }, run, nextId: id + 1 })
}

const thinkingStatus = (m: ModelT, t: TurnT | undefined): string => {
  if (m.live === null || t === undefined) return ""
  return m.live.tick <= LEAD ? "Fern is thinking" : "Fern is replying"
}

export type { Model }
