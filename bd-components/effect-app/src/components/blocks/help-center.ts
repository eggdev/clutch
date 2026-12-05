// Help centre: search the help centre, browse a topic and read an article with
// an outline that follows you. The outline marks the section in view (an
// IntersectionObserver on the article's scroll container) and a click on it
// scrolls to that section.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Calendar, ChevronRight, Icon, Search, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  type Article,
  CreditCardIcon,
  DoorOpenIcon,
  FocusMover,
  HELP_ARTICLES,
  LifeBuoyIcon,
  plural,
  POPULAR,
  ChevronLeftIcon,
  ScrollTopOnChange,
  searchArticles,
  ShieldCheckIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  TOPICS,
  UsersIcon,
  ZapIcon
} from "./_support"

const TOPIC_LOOK: Readonly<Record<string, { readonly icon: typeof ZapIcon; readonly tile: string }>> = {
  start: { icon: ZapIcon, tile: "bg-sky-500/20 text-sky-300" },
  bookings: { icon: Calendar, tile: "bg-violet-500/20 text-violet-300" },
  patients: { icon: UsersIcon, tile: "bg-pink-500/20 text-pink-300" },
  billing: { icon: CreditCardIcon, tile: "bg-emerald-500/20 text-emerald-300" },
  rooms: { icon: DoorOpenIcon, tile: "bg-orange-500/20 text-orange-300" },
  privacy: { icon: ShieldCheckIcon, tile: "bg-amber-500/20 text-amber-300" }
}

const TRY = ["reminders", "waitlist", "two-step"] as const

const SCROLLER = "help-center-scroll"
const sectionId = (id: string) => `help-center-section-${id}`

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Tried: { text: Schema.String },
  Picked: { delta: Schema.Number },
  OpenedArticle: { id: Schema.String },
  OpenedTopic: { id: Schema.String },
  Back: {},
  Spied: { id: Schema.String },
  Jumped: { id: Schema.String },
  Helpful: { value: Schema.String }
})

/**
 * The outline's scroll spy. An IntersectionObserver rooted at the scroll
 * container watches each section and the first one inside the top third counts
 * as in view; at the end of the page the last section wins. A click on the
 * outline (`jumpSeq`) scrolls the section into view and holds the observer
 * still while the scroll runs, so the outline does not flicker past the
 * sections in between.
 */
const Spy = behavior(
  "HelpCenterSpy",
  { ids: Schema.String, jumpSeq: Schema.Number, jumpId: Schema.String },
  ({ node, args, send }) => {
    const ids = args.ids.split("\n")
    const root = document.getElementById(SCROLLER)
    const visible = new Set<string>()
    let last = ""
    let locked = false
    let lockTimer: ReturnType<typeof setTimeout> | undefined
    let jumpSeq = args.jumpSeq
    const report = (id: string | undefined) => {
      if (id === undefined || id === last) return
      last = id
      send(Message.Spied({ id }) as never)
    }
    const pick = () => {
      if (locked) return
      if (root !== null && root.scrollTop + root.clientHeight >= root.scrollHeight - 2 && root.scrollTop > 0) return report(ids[ids.length - 1])
      report(ids.find((id) => visible.has(id)))
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.sectionId ?? ""
          if (entry.isIntersecting) visible.add(id)
          else visible.delete(id)
        }
        pick()
      },
      { root, rootMargin: "0px 0px -66% 0px", threshold: [0, 1] }
    )
    for (const el of node.querySelectorAll<HTMLElement>("[data-section-id]")) observer.observe(el)
    root?.addEventListener("scroll", pick, { passive: true })
    // After a click on the outline the choice holds (a short last section may
    // never reach the top) until the reader scrolls by hand.
    const release = (event: Event) => {
      if (event.type === "pointerdown" && event.target !== root) return
      locked = false
      pick()
    }
    const releasing = ["wheel", "touchstart", "pointerdown"] as const
    for (const name of releasing) root?.addEventListener(name, release, { passive: true })
    const cleanup = () => {
      observer.disconnect()
      root?.removeEventListener("scroll", pick)
      for (const name of releasing) root?.removeEventListener(name, release)
      if (lockTimer !== undefined) clearTimeout(lockTimer)
    }
    cleanup.update = (next: typeof args) => {
      if (next.jumpSeq === jumpSeq) return
      jumpSeq = next.jumpSeq
      last = next.jumpId
      locked = true
      if (lockTimer !== undefined) clearTimeout(lockTimer)
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      node.querySelector<HTMLElement>(`[data-section-id="${next.jumpId}"]`)?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" })
      lockTimer = undefined
    }
    return cleanup
  },
  { restart: "update" }
)

export const HelpCenter = Html.component({
  name: "HelpCenterBlock",
  model: Schema.Struct({
    view: Schema.String,
    topic: Schema.String,
    article: Schema.String,
    query: Schema.String,
    pick: Schema.Number,
    active: Schema.String,
    jumpSeq: Schema.Number,
    jumpId: Schema.String,
    helpful: Schema.String,
    focusSeq: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ view: "home", topic: "", article: "", query: "", pick: -1, active: "", jumpSeq: 0, jumpId: "", helpful: "", focusSeq: 0 }),
  update: {
    Typed: ($, { value }) => $.evolve({ query: value, pick: -1 }),
    Cleared: ($) => $.evolve({ query: "", pick: -1, focusSeq: $.model.focusSeq + 1 }),
    Tried: ($, { text }) => $.evolve({ query: text, pick: -1, focusSeq: $.model.focusSeq + 1 }),
    Picked: ($, { delta }) => {
      const hits = searchArticles(HELP_ARTICLES, $.model.query).length
      return hits === 0 ? $.model : $.evolve({ pick: Math.min(hits - 1, Math.max(0, $.model.pick + delta)) })
    },
    OpenedArticle: ($, { id }) => {
      const article = HELP_ARTICLES.find((a) => a.id === id)
      if (article === undefined) return $.model
      return $.evolve({
        view: "article",
        article: id,
        topic: article.topic,
        active: article.sections[0]?.id ?? "",
        helpful: "",
        query: "",
        pick: -1
      })
    },
    OpenedTopic: ($, { id }) => $.evolve({ view: "topic", topic: id, article: "", query: "", pick: -1 }),
    Back: ($) =>
      $.model.view === "article"
        ? $.evolve({ view: "topic", article: "", helpful: "" })
        : $.evolve({ view: "home", topic: "", article: "" }),
    Spied: ($, { id }) => ($.model.active === id ? $.model : $.evolve({ active: id })),
    Jumped: ($, { id }) => $.evolve({ active: id, jumpId: id, jumpSeq: $.model.jumpSeq + 1 }),
    Helpful: ($, { value }) => $.evolve({ helpful: value })
  },
  view: (h, model) => {
    const searching = model.query.trim() !== ""
    const hits = searching ? searchArticles(HELP_ARTICLES, model.query) : []
    const topic = TOPICS.find((t) => t.id === model.topic)
    const article = HELP_ARTICLES.find((a) => a.id === model.article)
    const countIn = (id: string) => HELP_ARTICLES.filter((a) => a.topic === id).length
    const optionId = (i: number) => `help-center-hit-${i}`

    const tile = (id: string, size: "sm" | "lg") => {
      const look = TOPIC_LOOK[id]!
      return h.span
        .attr("aria-hidden", "true")
        .class(cn("inline-flex shrink-0 items-center justify-center rounded-lg", look.tile, size === "sm" ? "size-8" : "size-10"))
        .children(Icon(h, look.icon, { className: size === "sm" ? "size-4" : "size-5" }))
    }

    const articleRow = (a: Article) =>
      h.li.key(a.id).children(
        Button(h, { variant: "ghost" })
          .attr("class", "flex h-auto w-full items-center justify-between gap-4 whitespace-normal rounded-lg px-3 py-2.5 text-left font-normal text-foreground hover:bg-muted/50 active:scale-100")
          .on("click", Message.OpenedArticle({ id: a.id }))
          .children(
            h.span.class("flex min-w-0 flex-col").children(
              h.span.class("text-sm font-medium").children(a.title),
              h.span.class("text-sm text-muted-foreground").children(a.blurb)
            ),
            h.span.class("flex shrink-0 items-center gap-3 text-xs text-muted-foreground").children(
              `${a.minutes} min`,
              Icon(h, ChevronRight, { className: "size-4" })
            )
          )
      )

    const backBar = (label: string) =>
      h.div.class("px-5 pt-5").children(
        Button(h, { variant: "ghost", className: "-ml-2 h-8 gap-1.5 px-2 text-sm font-semibold text-foreground" })
          .attr("data-focus", "back")
          .on("click", Message.Back())
          .children(Icon(h, ChevronLeftIcon, { className: "size-4" }), label)
      )

    const dropdown = searching
      ? h.div
          .key("results")
          .class("absolute inset-x-0 top-full z-20 mt-2 rounded-xl border border-border bg-popover p-1 text-left text-popover-foreground shadow-lg")
          .children(
            h.p.attr("role", "status").class("sr-only").children(hits.length === 0 ? "No results" : `${plural(hits.length, "result")}`),
            hits.length === 0
              ? h.p.class("px-3 py-3 text-sm text-muted-foreground").children(`No articles match “${model.query.trim()}”. Try a shorter word.`)
              : h.ul.attr("id", "help-center-hits").attr("role", "listbox").attr("aria-label", "Articles").class("flex flex-col").children(
                  hits.map((a, i) =>
                    h.li
                      .key(a.id)
                      .attr("id", optionId(i))
                      .attr("role", "option")
                      .attr("aria-selected", model.pick === i ? "true" : "false")
                      .class(cn("flex cursor-pointer flex-col rounded-lg px-3 py-2", model.pick === i ? "bg-muted" : "hover:bg-muted/60"))
                      // mousedown, so the click lands before the input loses focus.
                      .on("mousedown", Message.OpenedArticle({ id: a.id }), { preventDefault: true })
                      .children(
                        h.span.class("text-sm font-medium").children(a.title),
                        h.span.class("text-xs text-muted-foreground").children(a.blurb)
                      )
                  )
                )
          )
      : ""

    const home = h.div.key("home").class("flex flex-col px-5 pb-8").children(
      h.div.class("flex flex-col items-center gap-5 pb-2 pt-11 text-center").children(
        h.h1.class("text-4xl font-semibold tracking-tight").children("What can we help you with?"),
        h.div.class("flex w-full max-w-[36.5rem] items-center gap-4").children(
          Icon(h, Search, { className: "size-4 shrink-0 text-muted-foreground" }),
          h.div.class("relative flex-1").children(
            Input(h, { className: "h-12 bg-background pr-11 text-base" })
              .attr("type", "search")
              .attr("role", "combobox")
              .attr("aria-label", "Search the help centre")
              .attr("aria-expanded", searching ? "true" : "false")
              .attr("aria-controls", searching && hits.length > 0 ? "help-center-hits" : undefined)
              .attr("aria-activedescendant", model.pick >= 0 ? optionId(model.pick) : undefined)
              .attr("data-focus", "search")
              .attr("autocomplete", "off")
              .attr("spellcheck", "false")
              .attr("placeholder", "Search, like reminders or waitlist")
              .value(model.query)
              .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
              .on("keydown", ({ key }: { readonly key: string }) => {
                if (key === "Escape" && searching) return Message.Cleared()
                if (!searching) return undefined
                if (key === "ArrowDown") return Message.Picked({ delta: 1 })
                if (key === "ArrowUp") return Message.Picked({ delta: -1 })
                if (key === "Enter" && model.pick >= 0) return Message.OpenedArticle({ id: hits[model.pick]!.id })
                return undefined
              }),
            searching
              ? Button(h, { variant: "ghost", size: "icon-sm" })
                  .key("clear")
                  .attr("aria-label", "Clear search")
                  .class("absolute right-2 top-1/2 -translate-y-1/2")
                  .on("click", Message.Cleared())
                  .children(Icon(h, X, { className: "size-4" }))
              : "",
            dropdown
          )
        ),
        h.div.class("flex items-center gap-2 text-sm text-muted-foreground").children(
          "Try",
          ...TRY.map((word) =>
            Button(h, { variant: "outline", className: "h-8 px-3 text-sm font-semibold text-foreground" })
              .key(`try-${word}`)
              .on("click", Message.Tried({ text: word }))
              .children(word)
          )
        )
      ),
      h.h2.class("mb-3 mt-8 text-sm text-muted-foreground").children("Browse by topic"),
      h.ul.class("grid grid-cols-1 gap-3.5 @2xl:grid-cols-2 @4xl:grid-cols-3").children(
        TOPICS.map((t) =>
          h.li.key(t.id).class("flex").children(
            Button(h, { variant: "ghost" })
              .attr(
                "class",
                "flex h-auto w-full flex-col items-start justify-start gap-3 whitespace-normal rounded-xl border border-border p-4 text-left font-normal text-foreground hover:bg-muted/40 active:scale-100"
              )
              .on("click", Message.OpenedTopic({ id: t.id }))
              .children(
                tile(t.id, "sm"),
                h.span.class("flex flex-col gap-1.5").children(
                  h.span.class("text-sm font-semibold").children(t.title),
                  h.span.class("text-sm text-muted-foreground").children(t.blurb),
                  h.span.class("text-xs text-muted-foreground").children(plural(countIn(t.id), "article"))
                )
              )
          )
        )
      ),
      h.h2.class("mb-2 mt-10 text-sm text-muted-foreground").children("Popular articles"),
      h.ul.class("-mx-3 flex flex-col").children(POPULAR.map((id) => HELP_ARTICLES.find((a) => a.id === id)!).map(articleRow))
    )

    const topicView = topic
      ? h.div.key(`topic-${topic.id}`).class("flex flex-col pb-8").children(
          backBar("Help home"),
          h.div.class("flex items-center gap-3 px-5 pb-4 pt-6").children(
            tile(topic.id, "lg"),
            h.div.children(
              h.h1.class("text-2xl font-semibold tracking-tight").children(topic.title),
              h.p.class("text-sm text-muted-foreground").children(topic.blurb)
            )
          ),
          h.ul.class("flex flex-col px-2").children(HELP_ARTICLES.filter((a) => a.topic === topic.id).map(articleRow))
        )
      : ""

    const articleView = article && topic
      ? h.div.key(`article-${article.id}`).class("flex flex-col pb-10").children(
          backBar(topic.title),
          h.div
            .class("grid grid-cols-1 gap-x-8 gap-y-6 px-5 pt-6 @3xl:grid-cols-[12rem_1fr]")
            .onMount(Spy({ ids: article.sections.map((s) => s.id).join("\n"), jumpSeq: model.jumpSeq, jumpId: model.jumpId }))
            .children(
              h.nav.attr("aria-label", "On this page").class("hidden @3xl:block").children(
                h.div.class("sticky top-6 flex flex-col gap-2").children(
                  h.p.class("text-xs text-muted-foreground").children("On this page"),
                  h.ul.class("flex flex-col border-l border-border").children(
                    article.sections.map((s) => {
                      const on = model.active === s.id
                      return h.li.key(s.id).children(
                        h.button
                          .attr("type", "button")
                          .attr("aria-current", on ? "location" : undefined)
                          .class(
                            cn(
                              "-ml-px w-full cursor-pointer border-l-2 px-3 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                              on ? "border-sky-400 font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                            )
                          )
                          .on("click", Message.Jumped({ id: s.id }))
                          .children(s.title)
                      )
                    })
                  )
                )
              ),
              h.article.class("min-w-0").children(
                h.h1.class("text-2xl font-semibold tracking-tight").children(article.title),
                h.p.class("mt-1 text-sm text-muted-foreground").children(`${topic.title}, ${article.minutes} minute read`),
                article.sections.map((s) =>
                  h.section.key(s.id).attr("id", sectionId(s.id)).attr("data-section-id", s.id).class("mt-6 scroll-mt-4").children(
                    h.h2.class("text-base font-semibold").children(s.title),
                    s.body.map((p, i) => h.p.key(`${s.id}-${i}`).class("mt-2 text-sm leading-relaxed text-foreground").children(p))
                  )
                ),
                h.div.class("mt-8 flex items-center gap-3 border-t border-border pt-4 text-sm").children(
                  model.helpful === ""
                    ? h.span.key("ask").class("flex flex-wrap items-center gap-3").children(
                        h.span.class("text-muted-foreground").children("Was this article helpful?"),
                        Button(h, { variant: "outline", className: "h-8 gap-1.5 px-3 text-sm font-semibold text-foreground" })
                          .on("click", Message.Helpful({ value: "yes" }))
                          .children(Icon(h, ThumbsUpIcon, { className: "size-4" }), "Yes"),
                        Button(h, { variant: "outline", className: "h-8 gap-1.5 px-3 text-sm font-semibold text-foreground" })
                          .on("click", Message.Helpful({ value: "no" }))
                          .children(Icon(h, ThumbsDownIcon, { className: "size-4" }), "No")
                      )
                    : h.p.key("thanks").attr("role", "status").class("text-muted-foreground").children(
                        "Thank you. Your answer goes straight to the team that writes these."
                      )
                )
              )
            )
        )
      : ""

    return h.section
      .attr("aria-label", "Fernhill help centre")
      .class("@container flex h-[37.625rem] w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FocusMover({ seq: model.focusSeq, target: "search" }))
      .children(
        h.header.class("flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-5").children(
          h.div.class("flex items-center gap-2").children(
            Icon(h, LifeBuoyIcon, { className: "size-4 text-sky-400" }),
            h.span.class("text-sm font-semibold").children("Fernhill"),
            h.span.class("text-sm text-muted-foreground").children("Help")
          ),
          Button(h, {
            variant: "outline",
            className: "h-8 px-3 text-sm font-semibold text-foreground",
            element: h.a.attr("href", "mailto:support@fernhill.example")
          }).children("Contact support")
        ),
        h.div
          .attr("id", SCROLLER)
          .attr("tabindex", "-1")
          .class("min-h-0 flex-1 overflow-y-auto")
          .onMount(ScrollTopOnChange({ view: `${model.view}-${model.topic}-${model.article}` }))
          .children(model.view === "home" ? home : model.view === "topic" ? topicView : articleView)
      )
  }
})
