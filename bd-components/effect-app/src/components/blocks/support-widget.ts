// Help launcher: open help from the corner of an app page, search articles,
// read one or chat with the team. The page behind it is a made-up list of
// scheduled exports; the launcher and its panel sit in the corner of the page.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronRight, Icon, Search, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  AGENT,
  Avatar,
  Bubble,
  ChevronLeftIcon,
  EXPORT_ARTICLES,
  FocusMover,
  makeEnterToSend,
  makeTimer,
  MessageCircleIcon,
  MessageSquareIcon,
  plural,
  ScrollTopOnChange,
  searchArticles,
  SendIcon,
  StickToBottom,
  ThumbsDownIcon,
  ThumbsUpIcon
} from "./_support"

const NAV = ["Today", "Bookings", "Patients", "Exports", "Settings"] as const

const EXPORTS: ReadonlyArray<{ readonly name: string; readonly when: string; readonly state: "Ready" | "Running" | "Failed" | "Paused" }> = [
  { name: "Daily bookings to accounting", when: "Every day at 18:00. Last run Yesterday 18:00", state: "Ready" },
  { name: "Weekly no-show report", when: "Mondays at 07:00. Last run today 07:00", state: "Running" },
  { name: "Patient list for the insurer", when: "First of the month. Last run Nov 1, 06:00", state: "Failed" },
  { name: "Practitioner hours for payroll", when: "Every other Friday. Last run Oct 24, 17:00", state: "Paused" }
]

const STATE_BADGE = {
  Ready: { variant: "success-light", className: "" },
  Running: { variant: "info", className: "bg-sky-500/15 text-sky-300" },
  Failed: { variant: "error", className: "bg-red-500/15 text-red-300" },
  Paused: { variant: "outline", className: "text-muted-foreground" }
} as const

const CHAT_START = [{ id: "c1", from: "agent", text: "Hi Lena, I saw the insurer export failed this morning. Want me to look at it with you?" }]
const CHAT_REPLIES = [
  "Thanks. The insurer connection expired on Friday. I have sent you a link to sign in again, then the export runs on its own.",
  "Got it. I will keep an eye on the next run and write here if it fails again."
]

const Chat = Schema.Struct({ id: Schema.String, from: Schema.String, text: Schema.String })

const Message = UiSchema.TaggedEnum({
  Toggled: {},
  Closed: {},
  Typed: { value: Schema.String },
  Cleared: {},
  Opened: { id: Schema.String },
  Back: {},
  Helpful: { value: Schema.String },
  OpenedChat: {},
  ChatTyped: { value: Schema.String },
  ChatSent: {},
  ChatReplied: {},
  Picked: { delta: Schema.Number }
})

const Reply = makeTimer("SupportWidgetReply", Message.ChatReplied())
const EnterToSend = makeEnterToSend("SupportWidgetEnter", Message.ChatSent())

export const SupportWidget = Html.component({
  name: "SupportWidgetBlock",
  model: Schema.Struct({
    open: Schema.Boolean,
    view: Schema.String,
    query: Schema.String,
    pick: Schema.Number,
    article: Schema.String,
    helpful: Schema.String,
    chat: Schema.Array(Chat),
    draft: Schema.String,
    typing: Schema.Boolean,
    replies: Schema.Number,
    unread: Schema.Number,
    focusSeq: Schema.Number,
    focusTarget: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    open: false,
    view: "home",
    query: "",
    pick: -1,
    article: "",
    helpful: "",
    chat: CHAT_START as ReadonlyArray<{ id: string; from: string; text: string }>,
    draft: "",
    typing: false,
    replies: 0,
    unread: 1,
    focusSeq: 0,
    focusTarget: ""
  }),
  update: {
    Toggled: ($) =>
      $.model.open
        ? $.evolve({ open: false, focusSeq: $.model.focusSeq + 1, focusTarget: "launcher" })
        : $.evolve({ open: true, focusSeq: $.model.focusSeq + 1, focusTarget: $.model.view === "home" ? "search" : $.model.view === "chat" ? "chat" : "back" }),
    Closed: ($) => ($.model.open ? $.evolve({ open: false, focusSeq: $.model.focusSeq + 1, focusTarget: "launcher" }) : $.model),
    Typed: ($, { value }) => $.evolve({ query: value, pick: -1 }),
    Cleared: ($) => $.evolve({ query: "", pick: -1, focusSeq: $.model.focusSeq + 1, focusTarget: "search" }),
    Picked: ($, { delta }) => {
      const hits = searchArticles(EXPORT_ARTICLES, $.model.query).length
      if (hits === 0) return $.model
      return $.evolve({ pick: Math.min(hits - 1, Math.max(0, $.model.pick + delta)) })
    },
    Opened: ($, { id }) => $.evolve({ view: "article", article: id, helpful: "", focusSeq: $.model.focusSeq + 1, focusTarget: "back" }),
    Back: ($) => $.evolve({ view: "home", article: "", focusSeq: $.model.focusSeq + 1, focusTarget: "search" }),
    Helpful: ($, { value }) => $.evolve({ helpful: value }),
    OpenedChat: ($) => $.evolve({ view: "chat", unread: 0, focusSeq: $.model.focusSeq + 1, focusTarget: "chat" }),
    ChatTyped: ($, { value }) => $.evolve({ draft: value }),
    ChatSent: ($) => {
      const text = $.model.draft.trim()
      if (text === "") return $.model
      return $.evolve({
        chat: [...$.model.chat, { id: `u${$.model.chat.length}`, from: "me", text }],
        draft: "",
        typing: true
      })
    },
    ChatReplied: ($) => {
      if (!$.model.typing) return $.model
      const text = CHAT_REPLIES[Math.min($.model.replies, CHAT_REPLIES.length - 1)]!
      return $.evolve({
        chat: [...$.model.chat, { id: `a${$.model.chat.length}`, from: "agent", text }],
        typing: false,
        replies: $.model.replies + 1
      })
    }
  },
  view: (h, model) => {
    const hits = model.query.trim() === "" ? EXPORT_ARTICLES : searchArticles(EXPORT_ARTICLES, model.query)
    const searching = model.query.trim() !== ""
    const article = EXPORT_ARTICLES.find((a) => a.id === model.article)
    const chat = model.chat as ReadonlyArray<{ id: string; from: string; text: string }>
    const optionId = (i: number) => `support-widget-hit-${i}`

    const page = h.div.class("flex h-full flex-col").onMount(Reply({ on: model.typing, ms: 2000, token: chat.length })).children(
      h.nav.attr("aria-label", "Fernhill").class("flex h-12 shrink-0 items-center gap-5 border-b border-border px-4 text-sm").children(
        h.span.class("font-semibold text-foreground").children("Fernhill"),
        ...NAV.map((n) =>
          h.span
            .key(`nav-${n}`)
            .attr("aria-current", n === "Exports" ? "page" : undefined)
            .class(n === "Exports" ? "font-medium text-foreground" : "text-muted-foreground")
            .children(n)
        )
      ),
      h.div.class("flex flex-col gap-5 px-5 py-5").children(
        h.div.class("flex flex-col gap-1").children(
          h.h2.class("text-base font-semibold").children("Scheduled exports"),
          h.p.class("text-sm text-muted-foreground").children("Harbour Street sends these on their own. A failed run stays here until it runs again.")
        ),
        h.ul.class("flex flex-col").children(
          EXPORTS.map((e) => {
            const badge = STATE_BADGE[e.state]
            return h.li.key(e.name).class("flex items-center justify-between gap-4 py-2.5").children(
              h.div.class("min-w-0").children(
                h.p.class("truncate text-sm font-medium").children(e.name),
                h.p.class("truncate text-xs text-muted-foreground").children(e.when)
              ),
              Badge(h, { variant: badge.variant, size: "lg", className: cn("shrink-0", badge.className) }).children(e.state)
            )
          })
        )
      )
    )

    const articleRow = (a: (typeof EXPORT_ARTICLES)[number], i: number) =>
      h.li.key(a.id).attr("role", "presentation").children(
        Button(h, { variant: "ghost" })
          .attr(
            "class",
            cn(
              "flex h-auto w-full items-center justify-between gap-3 whitespace-normal rounded-lg px-2 py-2 text-left font-normal text-foreground active:scale-100",
              model.pick === i ? "bg-muted" : "hover:bg-muted/60"
            )
          )
          .attr("id", optionId(i))
          .attr("role", "option")
          .attr("aria-selected", model.pick === i ? "true" : "false")
          .on("click", Message.Opened({ id: a.id }))
          .children(
            h.span.class("flex min-w-0 flex-col").children(
              h.span.class("truncate text-sm font-medium").children(a.title),
              h.span.class("truncate text-xs text-muted-foreground").children(a.blurb)
            ),
            Icon(h, ChevronRight, { className: "size-4 shrink-0 text-muted-foreground" })
          )
      )

    const home = h.div.key("home").class("flex min-h-0 flex-1 flex-col").children(
      h.div.class("flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-7").children(
        h.h3.class("text-base font-semibold").children("Hi Lena, how can we help?"),
        h.div.class("relative").children(
          Icon(h, Search, { className: "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" }),
          Input(h, { className: "h-9 bg-background pl-9 pr-9 text-sm" })
            .attr("type", "search")
            .attr("role", "combobox")
            .attr("aria-label", "Search help articles")
            .attr("aria-expanded", "true")
            .attr("aria-controls", "support-widget-hits")
            .attr("aria-activedescendant", model.pick >= 0 ? optionId(model.pick) : undefined)
            .attr("data-focus", "search")
            .attr("autocomplete", "off")
            .attr("spellcheck", "false")
            .attr("placeholder", "Search, like export or pause")
            .value(model.query)
            .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
            .on("keydown", ({ key }: { readonly key: string }) => {
              if (key === "ArrowDown") return Message.Picked({ delta: 1 })
              if (key === "ArrowUp") return Message.Picked({ delta: -1 })
              if (key === "Enter" && model.pick >= 0) return Message.Opened({ id: hits[model.pick]!.id })
              return undefined
            }),
          searching
            ? Button(h, { variant: "ghost", size: "icon-sm" })
                .key("clear")
                .attr("type", "button")
                .attr("aria-label", "Clear search")
                .class("absolute right-1 top-1/2 size-7 -translate-y-1/2")
                .on("click", Message.Cleared())
                .children(Icon(h, X, { className: "size-4" }))
            : ""
        ),
        searching
          ? h.p.attr("role", "status").class("text-xs text-muted-foreground").children(
              hits.length === 0 ? `No articles match “${model.query.trim()}”.` : `${plural(hits.length, "article")} found`
            )
          : "",
        h.ul.attr("id", "support-widget-hits").attr("role", "listbox").attr("aria-label", "Help articles").class("-mx-2 flex flex-col pb-2").children(hits.map(articleRow))
      ),
      Button(h, { variant: "ghost" })
        .attr("class", "flex h-auto w-full shrink-0 items-center gap-3 rounded-none border-t border-border px-4 py-3 text-left font-normal text-foreground active:scale-100")
        .on("click", Message.OpenedChat())
        .children(
          h.span.class("relative inline-flex shrink-0").children(
            Avatar(h, { name: AGENT.name, hue: AGENT.hue }),
            h.span
              .attr("aria-hidden", "true")
              .class("absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-card text-foreground ring-2 ring-card")
              .children(Icon(h, MessageSquareIcon, { className: "size-2.5" }))
          ),
          h.span.class("flex min-w-0 flex-1 flex-col").children(
            h.span.class("text-sm font-medium").children("Chat with the team"),
            h.span.class("text-xs text-muted-foreground").children("Usually replies in 4 minutes")
          ),
          model.unread > 0
            ? h.span.class("flex min-w-5 items-center justify-center rounded-full bg-red-500/20 px-1.5 text-xs font-medium text-red-300").children(
                String(model.unread),
                h.span.class("sr-only").children(" unread")
              )
            : ""
        )
    )

    const backBar = (label: string) =>
      h.div.class("flex h-12 shrink-0 items-center border-b border-border px-2").children(
        Button(h, { variant: "ghost", className: "h-8 gap-1 px-2 text-sm font-semibold text-foreground" })
          .attr("data-focus", "back")
          .on("click", Message.Back())
          .children(Icon(h, ChevronLeftIcon, { className: "size-4" }), label)
      )

    const articleView = article
      ? h.div.key("article").class("flex min-h-0 flex-1 flex-col").children(
          h.div.class("flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4").children(
            h.h3.class("text-base font-semibold").children(article.title),
            article.sections.flatMap((s) => s.body).map((p, i) => h.p.key(`p${i}`).class("text-sm text-foreground").children(p))
          ),
          h.div.class("mx-4 flex items-center justify-between gap-3 border-t border-border py-3").children(
            model.helpful === ""
              ? h.span.key("ask").class("flex w-full items-center justify-between gap-3").children(
                  h.span.class("text-sm text-muted-foreground").children("Did this help?"),
                  h.span.class("flex gap-2").children(
                    Button(h, { variant: "outline", className: "h-8 gap-1.5 px-3 text-sm font-semibold text-foreground" })
                      .on("click", Message.Helpful({ value: "yes" }))
                      .children(Icon(h, ThumbsUpIcon, { className: "size-4" }), "Yes"),
                    Button(h, { variant: "outline", className: "h-8 gap-1.5 px-3 text-sm font-semibold text-foreground" })
                      .on("click", Message.Helpful({ value: "no" }))
                      .children(Icon(h, ThumbsDownIcon, { className: "size-4" }), "No")
                  )
                )
              : h.p.key("thanks").attr("role", "status").class("text-sm text-muted-foreground").children(
                  model.helpful === "yes" ? "Thanks. Glad it helped." : "Thanks. Chat with the team if you are still stuck."
                )
          )
        )
      : ""

    const chatView = h.div.key("chat").class("flex min-h-0 flex-1 flex-col").children(
      h.div
        .attr("role", "log")
        .attr("aria-label", "Messages")
        .attr("aria-live", "polite")
        .class("scrollbar-none flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3")
        .onMount(StickToBottom({ count: chat.length + (model.typing ? 1 : 0) }))
        .children(
          chat.map((c) =>
            h.div.key(c.id).class(cn("flex items-end gap-2", c.from === "me" ? "justify-end" : "justify-start")).children(
              c.from === "agent" ? Avatar(h, { name: AGENT.name, hue: AGENT.hue, className: "size-6 text-[0.625rem]" }) : "",
              Bubble(h, { mine: c.from === "me", className: "max-w-[80%] break-words" }).children(
                h.span.class("sr-only").children(c.from === "me" ? "You: " : `${AGENT.first}: `),
                c.text
              )
            )
          ),
          model.typing
            ? h.div.key("typing").attr("role", "status").class("flex items-end gap-2").children(
                Avatar(h, { name: AGENT.name, hue: AGENT.hue, className: "size-6 text-[0.625rem]" }),
                h.span.class("rounded-2xl rounded-tl-md border border-border bg-background px-3 py-2 text-xs text-muted-foreground").children(`${AGENT.first} is writing`)
              )
            : ""
        ),
      h.form
        .class("flex shrink-0 items-center gap-2 border-t border-border p-3")
        .on("submit", Message.ChatSent(), { preventDefault: true })
        .children(
          h.label.attr("for", "support-widget-message").class("sr-only").children("Message the team"),
          Input(h, { className: "h-9 flex-1 bg-background text-sm" })
            .attr("id", "support-widget-message")
            .attr("data-focus", "chat")
            .attr("autocomplete", "off")
            .attr("placeholder", "Write a message")
            .value(model.draft)
            .on("input", ({ value }: { readonly value: string }) => Message.ChatTyped({ value }))
            .onMount(EnterToSend({ enabled: model.draft.trim() !== "" })),
          Button(h, { size: "icon", disabled: model.draft.trim() === "" })
            .attr("type", "submit")
            .attr("aria-label", "Send")
            .children(Icon(h, SendIcon, { className: "size-4" }))
        )
    )

    const panel = model.open
      ? h.div
          .key("panel")
          .attr("id", "support-widget-panel")
          .attr("role", "dialog")
          .attr("aria-label", "Fernhill help")
          .class(
            "absolute bottom-[5.125rem] right-4 z-20 flex h-[min(29.875rem,calc(100%-6rem))] w-[min(21.875rem,calc(100%-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl"
          )
          .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.Closed() : undefined), { preventDefault: false })
          .onMount(ScrollTopOnChange({ view: `${model.view}-${model.article}` }))
          .children(
            model.view === "home"
              ? h.div.class("flex h-12 shrink-0 items-center border-b border-border px-4").children(
                  h.h2.class("text-sm font-semibold").children("Fernhill help")
                )
              : backBar("Back"),
            model.view === "home" ? home : model.view === "article" ? articleView : chatView
          )
      : ""

    return h.section
      .attr("aria-label", "Fernhill with a help launcher")
      .class("@container relative h-[36rem] w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        page,
        panel,
        h.button
          .attr("type", "button")
          .attr("data-focus", "launcher")
          .attr("aria-label", model.unread > 0 ? `Help, ${model.unread} unread` : "Help")
          .attr("aria-expanded", model.open ? "true" : "false")
          .attr("aria-controls", "support-widget-panel")
          .class(
            "absolute bottom-4 right-4 z-30 inline-flex size-12 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg outline-none transition-transform duration-150 hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-95"
          )
          .on("click", Message.Toggled())
          .children(
            Icon(h, model.open ? X : MessageCircleIcon, { className: "size-5" }),
            model.unread > 0 && !model.open
              ? h.span
                  .attr("aria-hidden", "true")
                  .class("absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-red-950 text-xs font-medium text-red-300 ring-2 ring-card")
                  .children(String(model.unread))
              : ""
          ),
        ""
      )
  }
})
