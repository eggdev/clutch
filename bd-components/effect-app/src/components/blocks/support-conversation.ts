// Support conversation: reply to a support agent, attach a picture, and
// resolve the thread once it is fixed. Quick replies send in one tap, the
// agent "writes" back after a moment, and a real file input takes the picture:
// it shows from an object URL that is revoked when you remove it.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ChevronRight, Icon, Paperclip, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  AGENT,
  Avatar,
  Bubble,
  CheckCheckIcon,
  CircleCheckIcon,
  hhmm,
  makeEnterToSend,
  makeTimer,
  SendIcon,
  StickToBottom
} from "./_support"

interface Msg {
  readonly id: string
  readonly from: "me" | "agent" | "note"
  readonly text: string
  /** Minutes after midnight. */
  readonly at: number
  /** An object URL of a picture sent with the message. */
  readonly image: string
  /** The label of a button under the message. */
  readonly action: string
}

const START: ReadonlyArray<Msg> = [
  { id: "s1", from: "me", text: "Hi, since this morning our Tuesday sessions show Mill Lane instead of Harbour Street. Patients are getting the wrong address in their reminders.", at: 9 * 60 + 12, image: "", action: "" },
  { id: "s2", from: "agent", text: "Thanks Lena, I can see it. Last night the sessions were copied from the Mill Lane template, so they took its address.", at: 9 * 60 + 15, image: "", action: "" },
  { id: "s3", from: "agent", text: "I have moved all 14 Tuesday sessions back to Harbour Street, and reminders sent from now on carry the right address. Could you check that they look right?", at: 9 * 60 + 16, image: "", action: "Open Tuesday sessions" }
]

const QUICK: ReadonlyArray<string> = ["They look right now", "Two still show Mill Lane", "Can you resend the reminders?"]

const REPLIES: Readonly<Record<string, string>> = {
  "They look right now": "Great. I have also added a check so a template copy can never change a clinic's address again.",
  "Two still show Mill Lane": "Thank you for checking. Send me the names of the two sessions and I will fix them now.",
  "Can you resend the reminders?": "Yes, I have queued them. Patients get the corrected address within five minutes."
}
const FALLBACK_REPLY = "Thanks, I am on it. I will reply here within a few minutes."

const MAX_IMAGE = 5 * 1024 * 1024

const MsgSchema = Schema.Struct({
  id: Schema.String,
  from: Schema.String,
  text: Schema.String,
  at: Schema.Number,
  image: Schema.String,
  action: Schema.String
})

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Sent: {},
  Quick: { text: Schema.String },
  Replied: {},
  Resolved: {},
  PickedFile: { name: Schema.String, size: Schema.Number, url: Schema.String },
  RejectedFile: { reason: Schema.String },
  RemovedFile: {},
  OpenedSessions: {}
})

const Reply = makeTimer("SupportConversationReply", Message.Replied())
const EnterToSend = makeEnterToSend("SupportConversationEnter", Message.Sent())

/**
 * The real file input: when a file is chosen it makes an object URL for the
 * preview and tells the component. It revokes a URL once the component no
 * longer shows it (the picture was removed or replaced) and is not in a sent
 * message (`keep`), and every URL it made when the block goes away.
 */
const Picker = behavior(
  "SupportConversationPicker",
  { url: Schema.String, keep: Schema.String },
  ({ node, args, send }) => {
    const created = new Set<string>()
    let shown = ""
    let keep = new Set<string>(args.keep === "" ? [] : args.keep.split("\n"))
    const msg = (m: typeof Message.Type) => send(m as never)
    const onChange = (event: Event) => {
      const input = event.target
      if (!(input instanceof HTMLInputElement) || input.type !== "file") return
      const file = input.files?.[0]
      input.value = ""
      if (file === undefined) return
      if (!file.type.startsWith("image/")) return msg(Message.RejectedFile({ reason: "Pick a picture: a PNG, JPG, GIF or WebP file." }))
      if (file.size > MAX_IMAGE) return msg(Message.RejectedFile({ reason: "That picture is over 5 MB. Pick a smaller one." }))
      const url = URL.createObjectURL(file)
      created.add(url)
      msg(Message.PickedFile({ name: file.name, size: file.size, url }))
    }
    node.addEventListener("change", onChange)
    const revoke = (url: string) => {
      if (url !== "" && created.delete(url)) URL.revokeObjectURL(url)
    }
    const cleanup = () => {
      node.removeEventListener("change", onChange)
      for (const url of created) URL.revokeObjectURL(url)
      created.clear()
    }
    cleanup.update = (next: typeof args) => {
      keep = new Set(next.keep === "" ? [] : next.keep.split("\n"))
      if (shown !== "" && next.url !== shown && !keep.has(shown)) revoke(shown)
      shown = next.url
    }
    return cleanup
  },
  { restart: "update" }
)

const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export const SupportConversation = Html.component({
  name: "SupportConversationBlock",
  model: Schema.Struct({
    messages: Schema.Array(MsgSchema),
    draft: Schema.String,
    quick: Schema.Array(Schema.String),
    resolved: Schema.Boolean,
    typing: Schema.Boolean,
    seen: Schema.Boolean,
    reply: Schema.String,
    clock: Schema.Number,
    nextId: Schema.Number,
    url: Schema.String,
    fileName: Schema.String,
    fileSize: Schema.Number,
    error: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    messages: START as ReadonlyArray<Msg>,
    draft: "",
    quick: QUICK as ReadonlyArray<string>,
    resolved: false,
    typing: false,
    seen: true,
    reply: "",
    clock: 9 * 60 + 20,
    nextId: 1,
    url: "",
    fileName: "",
    fileSize: 0,
    error: ""
  }),
  update: {
    Typed: ($, { value }) => $.evolve({ draft: value, error: "" }),
    Sent: ($) => send($, $.model.draft.trim()),
    Quick: ($, { text }) => ($.model.resolved ? $.model : send($, text, text)),
    Replied: ($) => {
      const m = $.model
      if (!m.typing) return $.model
      const reply: Msg = { id: `r${m.nextId}`, from: "agent", text: REPLIES[m.reply] ?? FALLBACK_REPLY, at: m.clock, image: "", action: "" }
      return $.evolve({ messages: [...m.messages, reply], typing: false, clock: m.clock + 1, nextId: m.nextId + 1, reply: "" })
    },
    Resolved: ($) => {
      const m = $.model
      if (m.resolved) {
        return $.evolve({ resolved: false, typing: false, messages: m.messages.filter((x) => x.from !== "note") })
      }
      const note: Msg = { id: `n${m.nextId}`, from: "note", text: "You marked this resolved", at: m.clock, image: "", action: "" }
      return $.evolve({ resolved: true, typing: false, messages: [...m.messages, note], nextId: m.nextId + 1 })
    },
    PickedFile: ($, { name, size, url }) => $.evolve({ url, fileName: name, fileSize: size, error: "" }),
    RejectedFile: ($, { reason }) => $.evolve({ error: reason }),
    RemovedFile: ($) => $.evolve({ url: "", fileName: "", fileSize: 0 }),
    OpenedSessions: ($) => {
      const m = $.model
      const note: Msg = { id: `n${m.nextId}`, from: "note", text: "Opened Tuesday sessions", at: m.clock, image: "", action: "" }
      return $.evolve({ messages: [...m.messages, note], nextId: m.nextId + 1 })
    }
  },
  view: (h, model) => {
    const messages = model.messages as ReadonlyArray<Msg>
    const lastMine = [...messages].reverse().find((m) => m.from === "me")
    const canSend = !model.resolved && (model.draft.trim() !== "" || model.url !== "")
    const keep = messages.filter((m) => m.image !== "").map((m) => m.image).join("\n")

    const item = (m: Msg, i: number) => {
      const prev = messages[i - 1]
      if (m.from === "note") {
        return h.li.key(m.id).class("mt-4 flex justify-center").children(h.span.class("text-xs text-muted-foreground").children(m.text))
      }
      const mine = m.from === "me"
      const first = prev === undefined || prev.from !== m.from
      return h.li.key(m.id).class(cn("flex gap-2.5", mine ? "flex-row-reverse" : "flex-row", first ? "mt-4" : "mt-1")).children(
        h.span.class("w-8 shrink-0").children(
          !mine && first ? Avatar(h, { name: AGENT.name, hue: AGENT.hue }) : ""
        ),
        h.div.class(cn("flex max-w-[85%] min-w-0 flex-col gap-1 @lg:max-w-[70%]", mine ? "items-end" : "items-start")).children(
          first
            ? h.p.class("text-xs text-muted-foreground").children(
                h.span.class("font-medium text-foreground").children(mine ? "You" : AGENT.name),
                ` ${hhmm(m.at)}`
              )
            : h.span.class("sr-only").children(`${mine ? "You" : AGENT.name}, ${hhmm(m.at)}`),
          Bubble(h, { mine, className: "break-words" }).children(
            m.image !== ""
              ? h.img
                  .attr("src", m.image)
                  .attr("alt", "Picture you sent")
                  .class(cn("max-h-48 max-w-full rounded-lg object-cover", m.text !== "" ? "mb-2" : ""))
              : "",
            m.text
          ),
          m.action !== ""
            ? Button(h, { variant: "outline", className: "h-8 gap-1.5 px-3 text-sm font-semibold text-foreground" })
                .on("click", Message.OpenedSessions())
                .children(m.action, Icon(h, ChevronRight, { className: "size-3.5" }))
            : "",
          mine && lastMine?.id === m.id && model.seen && !model.resolved
            ? h.span.class("flex items-center gap-1 text-xs text-muted-foreground").children(
                Icon(h, CheckCheckIcon, { className: "size-3.5 text-sky-400" }),
                `Seen by ${AGENT.first}`
              )
            : ""
        )
      )
    }

    return h.section
      .attr("aria-labelledby", "support-conversation-title")
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(Reply({ on: model.typing, ms: 2200, token: model.nextId }))
      .children(
        h.header.class("flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
          h.div.class("flex min-w-0 items-center gap-3").children(
            Avatar(h, { name: AGENT.name, hue: AGENT.hue, className: "size-10 text-sm" }),
            h.div.class("min-w-0").children(
              h.h2.attr("id", "support-conversation-title").class("truncate text-base font-semibold").children("Wrong clinic on Tuesday sessions"),
              h.p.class("truncate text-sm text-muted-foreground").children(`${AGENT.name}, Fernhill support. Usually replies in 4 minutes`)
            )
          ),
          model.resolved
            ? Button(h, { variant: "outline", className: "h-8 gap-1.5 px-3 text-sm font-semibold text-foreground" })
                .key("reopen")
                .on("click", Message.Resolved())
                .children("Reopen")
            : Button(h, { className: "h-8 gap-1.5 px-3 text-sm font-semibold" })
                .key("resolve")
                .on("click", Message.Resolved())
                .children(Icon(h, CircleCheckIcon, { className: "size-4" }), "Resolve")
        ),
        h.div
          .attr("tabindex", "0")
          .attr("aria-label", "Conversation")
          .class("scrollbar-none h-[26rem] overflow-y-auto px-4 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset")
          .onMount(StickToBottom({ count: messages.length + (model.typing ? 1 : 0) }))
          .children(
            h.div.attr("role", "separator").attr("aria-label", "Today").class("flex items-center gap-3 pt-4 text-xs text-muted-foreground").children(
              h.span.class("h-px flex-1 bg-border"),
              "Today",
              h.span.class("h-px flex-1 bg-border")
            ),
            h.ol.attr("role", "log").attr("aria-label", "Messages").attr("aria-live", "polite").class("flex flex-col").children(
              messages.map(item),
              model.typing
                ? h.li.key("typing").class("mt-4 flex items-end gap-2.5").children(
                    h.span.class("w-8 shrink-0").children(Avatar(h, { name: AGENT.name, hue: AGENT.hue })),
                    h.div
                      .attr("role", "status")
                      .class("flex items-center gap-2 rounded-2xl rounded-tl-md border border-border bg-background px-3.5 py-2.5 text-xs text-muted-foreground")
                      .children(
                        h.span.attr("aria-hidden", "true").class("flex gap-1").children(
                          [0, 150, 300].map((delay) =>
                            h.span
                              .key(`dot-${delay}`)
                              .class("size-1.5 rounded-full bg-muted-foreground motion-safe:animate-bounce")
                              .style({ animationDelay: `${delay}ms` })
                          )
                        ),
                        `${AGENT.first} is writing`
                      )
                  )
                : ""
            )
          ),
        model.resolved
          ? ""
          : h.ul
              .attr("aria-label", "Quick replies")
              .class("scrollbar-none flex gap-2 overflow-x-auto border-t border-border px-3 py-2.5")
              .children(
                (model.quick as ReadonlyArray<string>).map((q) =>
                  h.li.key(`q-${q}`).class("shrink-0").children(
                    Button(h, { variant: "outline", className: "h-8 px-3 text-sm font-semibold text-foreground" })
                      .on("click", Message.Quick({ text: q }))
                      .children(q)
                  )
                )
              ),
        h.form
          .class("flex flex-col gap-2 border-t border-border p-3")
          .on("submit", Message.Sent(), { preventDefault: true })
          .onMount(Picker({ url: model.url, keep }))
          .children(
            model.url !== ""
              ? h.div.key("preview").class("flex items-center gap-3 rounded-lg border border-border bg-background p-2 pr-3").children(
                  h.img.attr("src", model.url).attr("alt", `Preview of ${model.fileName}`).class("size-12 shrink-0 rounded-md object-cover"),
                  h.div.class("flex min-w-0 flex-1 flex-col").children(
                    h.span.class("truncate text-sm font-medium").children(model.fileName),
                    h.span.class("text-xs text-muted-foreground").children(kb(model.fileSize))
                  ),
                  Button(h, { variant: "ghost", size: "icon-sm" })
                    .attr("type", "button")
                    .attr("aria-label", `Remove ${model.fileName}`)
                    .on("click", Message.RemovedFile())
                    .children(Icon(h, X, { className: "size-4" }))
                )
              : "",
            model.error !== "" ? h.p.key("error").attr("role", "alert").class("text-xs text-destructive").children(model.error) : "",
            h.div.class("flex items-end gap-2").children(
              h.label
                .attr("for", "support-conversation-file")
                .class(
                  cn(
                    "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    model.resolved ? "pointer-events-none opacity-40" : ""
                  )
                )
                .children(
                  Icon(h, Paperclip, { className: "size-4" }),
                  h.span.class("sr-only").children("Attach a picture"),
                  h.input
                    .attr("id", "support-conversation-file")
                    .attr("type", "file")
                    .attr("accept", "image/*")
                    .attr("disabled", model.resolved ? "" : undefined)
                    .class("sr-only")
                ),
              h.label.attr("for", "support-conversation-reply").class("sr-only").children("Reply to Fernhill support"),
              Textarea(h, { className: "max-h-32 min-h-9 flex-1 resize-none bg-background px-3 py-2 text-base [field-sizing:content] md:text-sm" })
                .attr("id", "support-conversation-reply")
                .attr("rows", "1")
                .attr("placeholder", model.resolved ? "Reopen the conversation to reply." : "Write a reply")
                .attr("disabled", model.resolved ? "" : undefined)
                .value(model.draft)
                .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
                .onMount(EnterToSend({ enabled: canSend })),
              Button(h, { size: "icon", disabled: !canSend })
                .attr("type", "submit")
                .attr("aria-label", "Send")
                .children(Icon(h, SendIcon, { className: "size-4" }))
            ),
            model.resolved ? h.p.class("text-xs text-muted-foreground").children("Reopen the conversation to reply.") : ""
          )
      )
  }
})

/** Adds the draft (and any picture) as your message, then lets the agent "see" it and start writing. */
const send = ($: any, text: string, quick = "") => {
  const m = $.model
  if (m.resolved || (text === "" && m.url === "")) return m
  const mine: Msg = { id: `m${m.nextId}`, from: "me", text, at: m.clock, image: m.url, action: "" }
  return $.evolve({
    messages: [...m.messages, mine],
    draft: quick === "" ? "" : m.draft,
    quick: (m.quick as ReadonlyArray<string>).filter((q) => q !== quick),
    typing: true,
    seen: true,
    reply: quick,
    clock: m.clock + 1,
    nextId: m.nextId + 1,
    url: "",
    fileName: "",
    fileSize: 0,
    error: ""
  })
}
