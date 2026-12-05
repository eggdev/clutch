// Inbox triage: work through a clinic inbox from the keyboard. j and k (or the
// arrow keys) pick a message, Enter opens it, e archives, s snoozes, and z (or
// Cmd/Ctrl+Z) undoes the last move. Each move raises a toast with an Undo
// button. Left and right switch between the folders.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Switch } from "@/components/ui/switch"
import { Tabs } from "@/components/ui/tabs"
import { toast, Toaster } from "@/components/ui/sonner"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { ArchiveIcon, Avatar, ClockIcon, type Hue, InboxIcon, stampOf } from "./_support"

type Folder = "inbox" | "snoozed" | "archive"

interface Thread {
  readonly id: string
  readonly who: string
  readonly hue: Hue
  readonly subject: string
  readonly body: string
  readonly day: number
  readonly at: number
  readonly unread: boolean
  readonly folder: Folder
  /** Position in the original order, so a restored message goes back where it was. */
  readonly rank: number
}

const THREADS: ReadonlyArray<Thread> = [
  { id: "m1", who: "Grace Whitfield", hue: "pink", subject: "Can I move Thursday's physio?", body: "Hi, my son has a school play on Thursday afternoon. Could we move his 15:30 physio with Dr Haddad to Friday morning, any time before 11? Thank you, Grace.", day: 0, at: 10 * 60 + 48, unread: true, folder: "inbox", rank: 0 },
  { id: "m2", who: "Dr Omar Haddad", hue: "indigo", subject: "Running 20 minutes late", body: "Traffic on the ring road. Please let my 9:00 and 9:20 know I will be about 20 minutes late, and offer them the 12:40 slot if they would rather not wait.", day: 0, at: 8 * 60 + 41, unread: true, folder: "inbox", rank: 1 },
  { id: "m3", who: "Fernhill billing", hue: "emerald", subject: "Your November invoice is ready", body: "The invoice for Harbour Street covers 4 practitioners and 1,284 reminders. It will be paid by card on November 5. No action is needed.", day: 1, at: 9 * 60, unread: true, folder: "inbox", rank: 2 },
  { id: "m4", who: "Samuel Okafor", hue: "sky", subject: "Lost my reminder link", body: "I deleted the text with my booking link by mistake. My appointment is on the 4th with the dentist. Can you send it again to the same number?", day: 1, at: 8 * 60, unread: false, folder: "inbox", rank: 3 },
  { id: "m5", who: "Mill Lane clinic", hue: "orange", subject: "Borrowing room 2 next week", body: "Our treatment room is being repainted on Monday and Tuesday. Could Dr Fischer use your room 2 from 13:00 to 17:00 on both days?", day: 2, at: 15 * 60, unread: false, folder: "inbox", rank: 4 },
  { id: "m6", who: "Ines Varga", hue: "violet", subject: "Rota swap on Friday", body: "Could the front desk cover my Friday morning if I take Monday afternoon instead? I have asked Kofi already.", day: 3, at: 11 * 60, unread: false, folder: "snoozed", rank: 5 },
  { id: "m7", who: "Fernhill bookings", hue: "amber", subject: "Your booking page is live", body: "Patients can now book Harbour Street online. Share the link from Settings, then Booking page.", day: 4, at: 9 * 60 + 30, unread: false, folder: "archive", rank: 6 }
]

const FOLDERS: ReadonlyArray<{ readonly id: Folder; readonly label: string }> = [
  { id: "inbox", label: "Inbox" },
  { id: "snoozed", label: "Snoozed" },
  { id: "archive", label: "Archive" }
]

const EMPTY: Readonly<Record<Folder, readonly [string, string]>> = {
  inbox: ["Inbox zero", "Every message here has been dealt with."],
  snoozed: ["Nothing snoozed", "Press s on a message to bring it back on Monday."],
  archive: ["Nothing archived", "Press e on a message to put it away."]
}

const ThreadSchema = Schema.Struct({
  id: Schema.String,
  who: Schema.String,
  hue: Schema.String,
  subject: Schema.String,
  body: Schema.String,
  day: Schema.Number,
  at: Schema.Number,
  unread: Schema.Boolean,
  folder: Schema.String,
  rank: Schema.Number
})

const Move = Schema.Struct({
  id: Schema.String,
  thread: Schema.String,
  from: Schema.String,
  to: Schema.String
})

const Message = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
  Moved: { delta: Schema.Number, edge: Schema.String },
  Toggled: { id: Schema.String },
  Archive: { id: Schema.String },
  Snooze: { id: Schema.String },
  Undo: { id: Schema.String },
  Folder: { id: Schema.String, delta: Schema.Number },
  UnreadOnly: { on: Schema.Boolean }
})

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))

/**
 * The keyboard, focus and toasts. Keys are read on the whole card, so they
 * work wherever focus sits inside it; the arrows act only from a message row.
 * Focus follows the model (`focusSeq`), and a toast opens each time `toastSeq`
 * changes, with an Undo button that sends `Undo` for that move.
 */
const Inbox = behavior(
  "InboxTriageKeys",
  {
    focusSeq: Schema.Number,
    focusId: Schema.String,
    toastSeq: Schema.Number,
    toastText: Schema.String,
    toastMove: Schema.String
  },
  ({ node, args, send }) => {
    const msg = (m: typeof Message.Type) => send(m as never)
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || isTyping(event.target)) return
      const target = event.target as HTMLElement
      const inList = target.closest("[data-inbox-list]") !== null
      const key = event.key.toLowerCase()
      if ((event.metaKey || event.ctrlKey) && key === "z" && !event.shiftKey) {
        event.preventDefault()
        msg(Message.Undo({ id: "" }))
        return
      }
      if (event.metaKey || event.ctrlKey) return
      const go = (m: typeof Message.Type) => {
        event.preventDefault()
        msg(m)
      }
      if (key === "j" || (inList && key === "arrowdown")) return go(Message.Moved({ delta: 1, edge: "" }))
      if (key === "k" || (inList && key === "arrowup")) return go(Message.Moved({ delta: -1, edge: "" }))
      if (inList && key === "home") return go(Message.Moved({ delta: 0, edge: "first" }))
      if (inList && key === "end") return go(Message.Moved({ delta: 0, edge: "last" }))
      if (inList && key === "arrowleft") return go(Message.Folder({ id: "", delta: -1 }))
      if (inList && key === "arrowright") return go(Message.Folder({ id: "", delta: 1 }))
      if (key === "e") return go(Message.Archive({ id: "" }))
      if (key === "s") return go(Message.Snooze({ id: "" }))
      if (key === "z") return go(Message.Undo({ id: "" }))
    }
    node.addEventListener("keydown", onKey)

    let focusSeq = args.focusSeq
    let toastSeq = args.toastSeq
    const cleanup = () => node.removeEventListener("keydown", onKey)
    cleanup.update = (next: typeof args) => {
      if (next.focusSeq !== focusSeq) {
        focusSeq = next.focusSeq
        requestAnimationFrame(() => {
          node.querySelector<HTMLElement>(`[data-row-id="${next.focusId}"]`)?.focus()
        })
      }
      if (next.toastSeq !== toastSeq) {
        toastSeq = next.toastSeq
        if (next.toastMove === "") toast(next.toastText, { duration: 2500 })
        else {
          const id = next.toastMove
          toast(next.toastText, {
            duration: 6000,
            action: { label: "Undo", onClick: () => msg(Message.Undo({ id })) }
          })
        }
      }
    }
    return cleanup
  },
  { restart: "update" }
)

const visible = (threads: ReadonlyArray<Thread>, folder: string, unreadOnly: boolean, open: string) =>
  threads
    .filter((t) => t.folder === folder && (!unreadOnly || t.unread || t.id === open))
    .sort((a, b) => a.rank - b.rank)

export const InboxTriage = Html.component({
  name: "InboxTriageBlock",
  model: Schema.Struct({
    threads: Schema.Array(ThreadSchema),
    folder: Schema.String,
    unreadOnly: Schema.Boolean,
    selected: Schema.String,
    open: Schema.String,
    history: Schema.Array(Move),
    seq: Schema.Number,
    focusSeq: Schema.Number,
    focusId: Schema.String,
    toastSeq: Schema.Number,
    toastText: Schema.String,
    toastMove: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    threads: THREADS as ReadonlyArray<Thread>,
    folder: "inbox",
    unreadOnly: false,
    selected: "m1",
    open: "",
    history: [] as ReadonlyArray<{ id: string; thread: string; from: string; to: string }>,
    seq: 0,
    focusSeq: 0,
    focusId: "",
    toastSeq: 0,
    toastText: "",
    toastMove: ""
  }),
  update: {
    Selected: ($, { id }) => $.evolve({ selected: id }),
    Moved: ($, { delta, edge }) => {
      const m = $.model
      const list = visible(m.threads as ReadonlyArray<Thread>, m.folder, m.unreadOnly, m.open)
      if (list.length === 0) return $.model
      const at = Math.max(0, list.findIndex((t) => t.id === m.selected))
      const to = edge === "first" ? 0 : edge === "last" ? list.length - 1 : Math.min(list.length - 1, Math.max(0, at + delta))
      const id = list[to]!.id
      return $.evolve({ selected: id, focusSeq: m.focusSeq + 1, focusId: id })
    },
    Toggled: ($, { id }) => {
      const opening = $.model.open !== id
      return $.evolve({
        selected: id,
        open: opening ? id : "",
        threads: $.model.threads.map((t) => (t.id === id && t.unread ? { ...t, unread: false } : t))
      })
    },
    Archive: ($, { id }) => moveThread($, id, "archive"),
    Snooze: ($, { id }) => moveThread($, id, "snoozed"),
    Undo: ($, { id }) => {
      const m = $.model
      const index = id === "" ? m.history.length - 1 : m.history.findIndex((x) => x.id === id)
      const act = m.history[index]
      if (act === undefined) return $.model
      const thread = m.threads.find((t) => t.id === act.thread)
      // A message that has moved again since is left where it is.
      if (thread === undefined || thread.folder !== act.to) return $.evolve({ history: m.history.filter((x) => x.id !== act.id) })
      return $.evolve({
        threads: m.threads.map((t) => (t.id === act.thread ? { ...t, folder: act.from } : t)),
        history: m.history.filter((x) => x.id !== act.id),
        folder: act.from,
        selected: act.thread,
        focusSeq: m.focusSeq + 1,
        focusId: act.thread,
        toastSeq: m.toastSeq + 1,
        toastText: `Undone: ${thread.subject}`,
        toastMove: ""
      })
    },
    Folder: ($, { id, delta }) => {
      const m = $.model
      const at = FOLDERS.findIndex((f) => f.id === m.folder)
      const next = id !== "" ? id : FOLDERS[Math.min(FOLDERS.length - 1, Math.max(0, at + delta))]!.id
      if (next === m.folder) return $.model
      const first = visible(m.threads as ReadonlyArray<Thread>, next, m.unreadOnly, "")[0]
      return $.evolve({
        folder: next,
        open: "",
        selected: first?.id ?? "",
        // Arrow keys move focus to the first message; a click on a tab keeps focus there.
        ...(id === "" && first !== undefined ? { focusSeq: m.focusSeq + 1, focusId: first.id } : {})
      })
    },
    UnreadOnly: ($, { on }) => $.evolve({ unreadOnly: on, open: "" })
  },
  view: (h, model) => {
    const threads = model.threads as ReadonlyArray<Thread>
    const list = visible(threads, model.folder, model.unreadOnly, model.open)
    const active = list.find((t) => t.id === model.selected) ?? list[0]
    const inbox = threads.filter((t) => t.folder === "inbox")
    const unread = inbox.filter((t) => t.unread).length
    const count = (f: Folder) => threads.filter((t) => t.folder === f).length
    const [emptyTitle, emptyText] = model.unreadOnly && model.folder === "inbox" && threads.some((t) => t.folder === "inbox")
      ? ["No unread messages", "Turn off Unread only to see the rest."] as const
      : EMPTY[model.folder as Folder]

    const row = (t: Thread) => {
      const on = t.id === active?.id
      const open = model.open === t.id
      const detailId = `inbox-triage-detail-${t.id}`
      return h.li.key(t.id).children(
        Button(h, { variant: "ghost" })
          .attr(
            "class",
            cn(
              "flex h-auto w-full justify-start whitespace-normal rounded-lg p-0 text-left font-normal text-foreground active:scale-100",
              on || open ? "bg-muted/60" : "hover:bg-muted/40"
            )
          )
          .attr("data-row-id", t.id)
          .attr("tabindex", on ? "0" : "-1")
          .attr("aria-expanded", open ? "true" : "false")
          .attr("aria-controls", detailId)
          .on("click", Message.Toggled({ id: t.id }))
          .children(
            h.span.class("grid w-full grid-cols-[0.5rem_auto_1fr_auto] items-center gap-x-3 px-3 py-2.5").children(
              h.span
                .attr("aria-hidden", "true")
                .class(cn("size-2 rounded-full bg-sky-400 motion-safe:transition-transform", t.unread ? "scale-100" : "scale-0")),
              Avatar(h, { name: t.who, hue: t.hue }),
              h.span.class("flex min-w-0 flex-col").children(
                h.span.class(cn("truncate text-sm", t.unread ? "font-semibold text-foreground" : "font-normal text-foreground/90")).children(
                  t.unread ? h.span.class("sr-only").children("Unread, ") : "",
                  t.who
                ),
                h.span.class("truncate text-sm text-muted-foreground").children(
                  h.span.class(t.unread ? "text-foreground" : "").children(t.subject),
                  h.span.class("ml-2 hidden @md:inline").children(t.body)
                )
              ),
              h.span.class("self-start pt-0.5 text-xs tabular-nums whitespace-nowrap text-muted-foreground").children(stampOf(t.day, t.at))
            )
          ),
        open
          ? h.div.key("detail").attr("id", detailId).class("flex flex-col gap-3 pb-3 pl-[4.25rem] pr-3 pt-1").children(
              h.p.class("text-sm text-foreground").children(t.body),
              h.div.class("flex flex-wrap gap-2").children(
                model.folder !== "archive"
                  ? Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold text-foreground" })
                      .on("click", Message.Archive({ id: t.id }))
                      .children(Icon(h, ArchiveIcon, { className: "size-4" }), "Archive")
                  : "",
                model.folder !== "snoozed"
                  ? Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold text-foreground" })
                      .on("click", Message.Snooze({ id: t.id }))
                      .children(Icon(h, ClockIcon, { className: "size-4" }), "Snooze until Monday")
                  : ""
              )
            )
          : ""
      )
    }

    return h.div.class("w-full").children(
      h.section
        .attr("aria-labelledby", "inbox-triage-title")
        .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
        .onMount(
          Inbox({
            focusSeq: model.focusSeq,
            focusId: model.focusId,
            toastSeq: model.toastSeq,
            toastText: model.toastText,
            toastMove: model.toastMove
          })
        )
        .children(
          h.header.class("flex items-center justify-between gap-3 px-5 pt-5").children(
            h.div.class("flex items-baseline gap-2").children(
              h.h2.attr("id", "inbox-triage-title").class("text-base font-semibold").children("Harbour Street inbox"),
              h.p.class("text-sm text-muted-foreground").children(
                RollingNumber(h, { key: "inbox-unread", text: String(unread) }),
                " unread"
              )
            ),
            h.label.attr("for", "inbox-triage-unread").class("flex cursor-pointer items-center gap-3 text-sm text-muted-foreground").children(
              "Unread only",
              Switch(h, {
                key: "inbox-triage-unread",
                id: "inbox-triage-unread",
                checked: model.unreadOnly,
                onCheckedChange: (on) => Message.UnreadOnly({ on })
              })
            )
          ),
          Tabs(h, {
            key: "inbox-triage-folders",
            value: model.folder,
            onValueChange: (id) => Message.Folder({ id, delta: 0 }),
            tabs: FOLDERS.map((f) => f.id),
            view: (tabs) =>
              tabs.root({ className: "mt-3 border-b border-border px-5" }).children(
                tabs.list({ className: "h-auto justify-start gap-1 rounded-none bg-transparent p-0" }).attr("aria-label", "Folders").children(
                  FOLDERS.map((f) =>
                    tabs
                      .trigger(f.id, {
                        className:
                          "h-11 rounded-none px-2 text-sm font-medium text-muted-foreground data-[state=active]:text-foreground [&>div]:inset-x-0 [&>div]:bottom-0 [&>div]:top-auto [&>div]:h-0.5 [&>div]:rounded-none [&>div]:bg-sky-400 [&>div]:shadow-none"
                      })
                      .children(
                        h.span.class("flex items-center gap-1.5").children(
                          f.label,
                          h.span.class("text-xs tabular-nums text-muted-foreground").children(
                            RollingNumber(h, { key: `inbox-count-${f.id}`, text: String(count(f.id)) })
                          )
                        )
                      )
                  )
                )
              )
          }),
          h.div.class("min-h-[21.5rem] px-3 py-1").children(
            list.length === 0
              ? h.div.key("empty").class("flex flex-col items-center gap-2 px-4 py-16 text-center").children(
                  Icon(h, InboxIcon, { className: "size-6 text-muted-foreground" }),
                  h.p.class("text-sm font-medium").children(emptyTitle),
                  h.p.class("text-sm text-muted-foreground").children(emptyText)
                )
              : h.ul.key("list").attr("aria-label", "Messages").attr("data-inbox-list", "").class("flex flex-col").children(list.map(row))
          ),
          h.footer
            .class("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-5 py-3.5 text-sm text-muted-foreground")
            .children(
              h.p.children("Up and down pick a message. Left and right switch folders."),
              h.p.class("flex items-center gap-3").children(
                ...[["E", "archive"], ["S", "snooze"], ["Z", "undo"]].map(([key, label]) =>
                  h.span.key(`hint-${key}`).class("flex items-center gap-2 text-xs").children(
                    Kbd(h, { className: "size-[1.375rem] justify-center px-0 py-0" }).children(key!),
                    label!
                  )
                )
              )
            ),
          h.p.attr("role", "status").attr("aria-live", "polite").class("sr-only").children(model.toastText)
        ),
      Toaster(h, { key: "inbox-triage-toaster", position: "bottom-center", theme: "dark" })
    )
  }
})

/** Moves a message to a folder (the selected one when `id` is empty) and raises the Undo toast. */
const moveThread = ($: any, id: string, to: Folder) => {
  const m = $.model
  const list = visible(m.threads as ReadonlyArray<Thread>, m.folder, m.unreadOnly, m.open)
  const target = id !== "" ? id : (list.find((t) => t.id === m.selected) ?? list[0])?.id
  const thread = (m.threads as ReadonlyArray<Thread>).find((t) => t.id === target)
  if (thread === undefined || thread.folder === to) return m
  const at = list.findIndex((t) => t.id === thread.id)
  const next = list[at + 1] ?? list[at - 1]
  const actId = String(m.seq + 1)
  return $.evolve({
    threads: (m.threads as ReadonlyArray<Thread>).map((t) => (t.id === thread.id ? { ...t, folder: to } : t)),
    history: [...m.history, { id: actId, thread: thread.id, from: thread.folder, to }],
    seq: m.seq + 1,
    selected: next?.id ?? "",
    open: m.open === thread.id ? "" : m.open,
    focusSeq: m.focusSeq + 1,
    focusId: next?.id ?? "",
    toastSeq: m.toastSeq + 1,
    toastText: `${to === "archive" ? "Archived" : "Snoozed until Monday"}: ${thread.subject}`,
    toastMove: actId
  })
}
