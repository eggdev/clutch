// Selection toolbar: select requests on a waiting list and act on all of them
// at once from a bar that rises under the list. Archive and delete can be undone.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Check, Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { Trash2Icon } from "./_plans-icons"
import { ArchiveIcon, Chip } from "./_clinic-ui"
import { RollingNumber } from "./_roll"

interface Request {
  readonly id: string
  readonly name: string
  readonly detail: string
  readonly urgent: boolean
  readonly days: number
}

const REQUESTS: ReadonlyArray<Request> = [
  { id: "r1", name: "Amara Okafor", detail: "Physiotherapy follow-up with Dr Lena Brandt, Harbour Street", urgent: true, days: 9 },
  { id: "r2", name: "Tomasz Wiśniewski", detail: "Hearing test with Priya Raman, Mill Lane", urgent: false, days: 6 },
  { id: "r3", name: "Hana Sato", detail: "Child vaccination with Dr Owen Price, Northgate", urgent: true, days: 5 },
  { id: "r4", name: "Diego Alvarez", detail: "Dental check with Dr Mia Laurent, The Quay", urgent: false, days: 4 },
  { id: "r5", name: "Freya Lindqvist", detail: "Blood test with Nurse Sam Cole, Harbour Street", urgent: false, days: 3 },
  { id: "r6", name: "Kwame Mensah", detail: "Knee review with Dr Lena Brandt, Orchard Road", urgent: false, days: 3 },
  { id: "r7", name: "Isla Mackenzie", detail: "Skin check with Dr Ravi Shah, Mill Lane", urgent: true, days: 2 },
  { id: "r8", name: "Yusuf Demir", detail: "Eye test with Priya Raman, Northgate", urgent: false, days: 1 }
]
const order = (id: string) => REQUESTS.findIndex((r) => r.id === id)
const requests = (n: number) => `${n} ${n === 1 ? "request" : "requests"}`

const Notice = Schema.Struct({
  kind: Schema.Literals(["archived", "deleted", "offered"]),
  ids: Schema.Array(Schema.String)
})

const Message = UiSchema.TaggedEnum({
  Toggled: { id: Schema.String, on: Schema.Boolean },
  ToggledAll: { on: Schema.Boolean },
  Cleared: {},
  Offered: {},
  Archived: {},
  Deleted: {},
  Undone: {}
})

/** Escape clears the selection from anywhere on the page while the bar is showing. */
const EscapeClears = Mount.makeStream("SelectionToolbarEscape", { args: {} }, (node: unknown) =>
  Stream.callback<typeof Message.Type>((queue) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "Escape" && node.querySelector("[role=toolbar]")) Queue.offerUnsafe(queue, Message.Cleared())
      }
      document.addEventListener("keydown", onKey)
      yield* Effect.addFinalizer(() => Effect.sync(() => document.removeEventListener("keydown", onKey)))
    })
  )
)

export const SelectionToolbar = Html.component({
  name: "SelectionToolbarBlock",
  model: Schema.Struct({
    present: Schema.Array(Schema.String),
    selected: Schema.Array(Schema.String),
    notice: Schema.NullOr(Notice)
  }),
  message: Message
}).make({
  init: () => ({ present: REQUESTS.map((r) => r.id), selected: ["r1", "r3"], notice: null }),
  update: {
    Toggled: ($, { id, on }) =>
      $.evolve({ selected: on ? [...$.model.selected.filter((s) => s !== id), id] : $.model.selected.filter((s) => s !== id) }),
    ToggledAll: ($, { on }) => $.evolve({ selected: on ? [...$.model.present] : [] }),
    Cleared: ($) => $.evolve({ selected: [] }),
    Offered: ($) =>
      $.model.selected.length === 0 ? $.model : $.evolve({ selected: [], notice: { kind: "offered" as const, ids: $.model.selected } }),
    Archived: ($) =>
      $.model.selected.length === 0
        ? $.model
        : $.evolve({
          present: $.model.present.filter((p) => !$.model.selected.includes(p)),
          selected: [],
          notice: { kind: "archived" as const, ids: $.model.selected }
        }),
    Deleted: ($) =>
      $.model.selected.length === 0
        ? $.model
        : $.evolve({
          present: $.model.present.filter((p) => !$.model.selected.includes(p)),
          selected: [],
          notice: { kind: "deleted" as const, ids: $.model.selected }
        }),
    Undone: ($) =>
      $.model.notice === null || $.model.notice.kind === "offered"
        ? $.model
        : $.evolve({ present: [...$.model.present, ...$.model.notice.ids].sort((a, b) => order(a) - order(b)), notice: null })
  },
  view: (h, model) => {
    const rows = REQUESTS.filter((r) => model.present.includes(r.id))
    const count = model.selected.length
    const all = rows.length > 0 && count === rows.length
    const notice = model.notice
    const noticeText =
      notice === null
        ? ""
        : notice.kind === "offered"
        ? `Slot offers sent to ${requests(notice.ids.length)}.`
        : notice.kind === "archived"
        ? `${requests(notice.ids.length)} archived`
        : `${requests(notice.ids.length)} deleted`

    const row = (r: Request) => {
      const on = model.selected.includes(r.id)
      const id = `waiting-${r.id}`
      return h.li.key(r.id).children(
        h.label
          .attr("for", id)
          .attr("class", "group relative isolate flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring")
          .children(
            h.span
              .attr("aria-hidden", "true")
              .attr("class", cn("absolute inset-0 -z-10 rounded-lg", on ? "bg-muted" : "group-hover:bg-muted/50")),
            Checkbox(h, { key: id, id, checked: on, onCheckedChange: (next) => Message.Toggled({ id: r.id, on: next }) }),
            h.span.attr("class", "flex min-w-0 flex-1 flex-col").children(
              h.span.attr("class", "truncate text-sm font-medium").children(r.name),
              h.span.attr("class", "truncate text-xs text-muted-foreground").children(r.detail)
            ),
            r.urgent ? Chip(h, "orange", "hidden @sm:inline").children("Urgent") : "",
            h.span.attr("class", "w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground").children(
              `${r.days} ${r.days === 1 ? "day" : "days"}`
            )
          )
      )
    }

    const action = (label: string, icon: any, msg: typeof Message.Type) =>
      Button(h, { variant: "ghost", size: "sm", className: "h-8 gap-1.5 px-3 text-sm font-semibold text-foreground" })
        .on("click", msg)
        .children(Icon(h, icon, { size: 16 }), h.span.attr("class", "hidden @md:inline").children(label), h.span.attr("class", "sr-only @md:hidden").children(label))

    const bar = count === 0
      ? ""
      : h.div.key("bar").attr("class", "pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-3").children(
        h.div
          .attr("role", "toolbar")
          .attr("aria-label", "Selected requests")
          .attr(
            "class",
            "pointer-events-auto flex max-w-full animate-in fade-in-0 slide-in-from-bottom-4 items-center gap-1 rounded-full border border-border bg-popover p-1.5 pl-4 text-popover-foreground shadow-lg backdrop-blur-md duration-200 motion-reduce:animate-none"
          )
          .children(
            h.span.attr("class", "mr-2 whitespace-nowrap text-sm font-medium tabular-nums").children(RollingNumber(h, { key: "selected-count", text: String(count) }), ` ${count === 1 ? "request" : "requests"} selected`),
            action("Offer slot", Check, Message.Offered()),
            action("Archive", ArchiveIcon, Message.Archived()),
            action("Delete", Trash2Icon, Message.Deleted()),
            h.span.attr("aria-hidden", "true").attr("class", "mx-1 h-5 w-px bg-border"),
            Button(h, { variant: "ghost", size: "icon-sm" })
              .attr("aria-label", "Clear selection")
              .on("click", Message.Cleared())
              .children(Icon(h, X, { size: 16 }))
          )
      )

    return Card(h, { className: "relative w-full overflow-hidden rounded-2xl @container" })
      .attr("aria-label", "Waiting list")
      .onMount(EscapeClears({}))
      .children(
        h.div.attr("class", "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
          h.div.children(
            h.h2.attr("class", "text-base font-semibold").children("Waiting list"),
            h.p.attr("class", "text-sm text-muted-foreground").children(`${requests(rows.length)} for an earlier slot`)
          ),
          notice === null
            ? ""
            : h.p.key("notice").attr("class", "flex items-center gap-3 text-sm text-muted-foreground").children(
              noticeText,
              notice.kind === "offered"
                ? ""
                : Button(h, { variant: "outline", size: "sm" }).on("click", Message.Undone()).children("Undo")
            )
        ),
        h.div.attr("class", "flex min-h-11 items-center gap-3 border-b border-border px-5 text-sm text-muted-foreground").children(
          Checkbox(h, {
            key: "waiting-all",
            id: "waiting-all",
            checked: all ? true : count > 0 ? "indeterminate" : false,
            disabled: rows.length === 0,
            attrs: { "aria-label": "Select all requests" },
            onCheckedChange: () => Message.ToggledAll({ on: !all })
          }),
          h.label.attr("for", "waiting-all").attr("class", "flex-1 cursor-pointer py-3").children(count > 0 ? `${count} of ${rows.length}` : "Select all")
        ),
        rows.length === 0
          ? h.p.attr("class", "px-5 py-10 text-center text-sm text-muted-foreground").children("No requests waiting.")
          : h.ul.attr("aria-label", "Requests").attr("class", "flex flex-col gap-0.5 p-2 pb-24").children(rows.map(row)),
        bar,
        h.p.attr("aria-live", "polite").attr("class", "sr-only").children(
          notice !== null ? `${noticeText}${notice.kind === "offered" ? "" : "."}` : count > 0 ? `${requests(count)} selected.` : ""
        )
      )
  }
})
