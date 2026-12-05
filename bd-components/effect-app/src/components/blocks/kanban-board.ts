// Kanban board: drag cards between columns with live work-in-progress limits,
// or lift and move them with the keyboard (Space lifts, arrows move, Space
// drops, Escape puts the card back; Enter opens it). The drag machinery is the
// ported ix-kanban; this block adds the cards, the limits, the swimlane view,
// the add-card forms and the card dialog.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Kanban } from "@/components/ui/ix-kanban"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  CalendarIcon,
  Initials,
  ListTreeIcon,
  PillSwitch,
  PlusIcon,
  type Person,
  type Tone,
  TONE
} from "./_board-kit"
import { RollingNumber } from "./_roll"

const PEOPLE: Record<string, Person> = {
  iv: { id: "iv", name: "Ines Varga", initials: "IV", tone: "blue" },
  tr: { id: "tr", name: "Tomas Reyes", initials: "TR", tone: "green" },
  nh: { id: "nh", name: "Noor Haddad", initials: "NH", tone: "orange" },
  km: { id: "km", name: "Kofi Mensah", initials: "KM", tone: "violet" },
  lb: { id: "lb", name: "Lena Brandt", initials: "LB", tone: "pink" },
  ap: { id: "ap", name: "Arjun Patel", initials: "AP", tone: "green" }
}

const COLUMNS: ReadonlyArray<{ readonly id: string; readonly title: string; readonly limit?: number }> = [
  { id: "todo", title: "To do" },
  { id: "doing", title: "Doing", limit: 3 },
  { id: "checking", title: "Checking", limit: 2 },
  { id: "shipped", title: "Shipped" }
]

const LANES = [
  { id: "urgent", title: "Urgent" },
  { id: "rest", title: "Everything else" }
] as const

const LABELS: Record<string, Tone> = { "Patient app": "blue", "Front desk": "orange", Rooms: "violet", Reports: "pink" }

const Card = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  about: Schema.String,
  label: Schema.String,
  due: Schema.String,
  done: Schema.Number,
  subtasks: Schema.Number,
  points: Schema.Number,
  owner: Schema.String,
  status: Schema.String,
  urgent: Schema.Boolean
})
type Card = typeof Card.Type

const initialCards: ReadonlyArray<Card> = [
  { id: "FH-214", title: "Patients can cancel from the reminder text", about: "A reply of C cancels the visit and frees the slot for the waitlist.", label: "Patient app", due: "Nov 18", done: 0, subtasks: 4, points: 3, owner: "nh", status: "todo", urgent: true },
  { id: "FH-219", title: "Print the day sheet for each room", about: "One printable sheet per room lists the day's visits in time order.", label: "Rooms", due: "Nov 24", done: 0, subtasks: 2, points: 2, owner: "km", status: "todo", urgent: false },
  { id: "FH-221", title: "Weekly no-show report by clinic", about: "A weekly report lists the visits that were missed at each clinic.", label: "Reports", due: "Nov 27", done: 1, subtasks: 3, points: 3, owner: "ap", status: "todo", urgent: false },
  { id: "FH-203", title: "Check in a patient with their date of birth", about: "The front desk confirms who is arriving by asking for their date of birth.", label: "Front desk", due: "Nov 13", done: 2, subtasks: 3, points: 2, owner: "iv", status: "doing", urgent: true },
  { id: "FH-207", title: "Block a room for cleaning between visits", about: "A room can be held for ten minutes after a visit so it is cleaned before the next.", label: "Rooms", due: "Nov 16", done: 1, subtasks: 4, points: 5, owner: "tr", status: "doing", urgent: false },
  { id: "FH-198", title: "Show the next free slot on the clinic page", about: "The clinic page names the next open appointment so patients can book it at once.", label: "Patient app", due: "Nov 12", done: 3, subtasks: 3, points: 3, owner: "lb", status: "checking", urgent: false },
  { id: "FH-190", title: "Export visits as a spreadsheet", about: "Visits for a date range can be downloaded as a spreadsheet.", label: "Reports", due: "Nov 6", done: 2, subtasks: 2, points: 2, owner: "ap", status: "shipped", urgent: false },
  { id: "FH-187", title: "Waitlist offers a slot by text", about: "When a slot frees up, the first person on the waitlist is offered it by text.", label: "Patient app", due: "Nov 4", done: 4, subtasks: 4, points: 5, owner: "nh", status: "shipped", urgent: true }
]

type Mode = "status" | "lanes"

const containerId = (mode: Mode, status: string, urgent: boolean) =>
  mode === "status" ? status : `${status}:${urgent ? "urgent" : "rest"}`

const Layout = Schema.Array(Schema.Struct({ id: Schema.String, ids: Schema.Array(Schema.String) }))
type Layout = typeof Layout.Type

/** Cards re-sorted and re-filed to match a drag layout (a container id is a status, or `status:lane`). */
const applyLayout = (cards: ReadonlyArray<Card>, layout: Layout): ReadonlyArray<Card> => {
  const byId = new Map(cards.map((c) => [c.id, c]))
  const out: Array<Card> = []
  for (const { id, ids } of layout) {
    const [status = "", lane] = id.split(":")
    for (const cardId of ids) {
      const c = byId.get(cardId)
      if (c !== undefined) out.push({ ...c, status, urgent: lane === undefined ? c.urgent : lane === "urgent" })
    }
  }
  return out
}

const overLimit = (cards: ReadonlyArray<Card>): ReadonlyArray<string> =>
  COLUMNS.filter((c) => c.limit !== undefined && cards.filter((x) => x.status === c.id).length > c.limit).map((c) => c.title)

const Message = UiSchema.TaggedEnum({
  Dragged: { layout: Layout },
  Dropped: { layout: Layout, previous: Layout },
  SwitchedMode: { mode: Schema.String },
  Opened: { id: Schema.String },
  Closed: {},
  OpenedAdd: { container: Schema.String },
  ClosedAdd: {},
  EditedDraft: { value: Schema.String },
  Added: {}
})

const cardLabel = (c: Card) => `${c.id}, ${c.title}, in ${COLUMNS.find((x) => x.id === c.status)?.title}, due ${c.due}`

export const KanbanBoard = Html.component({
  name: "KanbanBoardBlock",
  model: Schema.Struct({
    cards: Schema.Array(Card),
    mode: Schema.String,
    openCard: Schema.NullOr(Schema.String),
    addIn: Schema.NullOr(Schema.String),
    draft: Schema.String,
    nextNumber: Schema.Number,
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ cards: initialCards, mode: "status", openCard: null, addIn: null, draft: "", nextNumber: 224, notice: "" }),
  update: {
    // Live preview while a card is dragged: the board follows the pointer.
    Dragged: ($, { layout }) => $.evolve({ cards: applyLayout($.model.cards, layout), notice: "" }),
    // A finished drag: a column over its limit sends the card back.
    Dropped: ($, { layout, previous }) => {
      const next = applyLayout($.model.cards, layout)
      const over = overLimit(next)
      return over.length === 0
        ? $.evolve({ cards: next, notice: "" })
        : $.evolve({ cards: applyLayout($.model.cards, previous), notice: `${over[0]} is at its limit, so the card went back.` })
    },
    SwitchedMode: ($, { mode }) => $.evolve({ mode, addIn: null, draft: "" }),
    Opened: ($, { id }) => $.evolve({ openCard: id }),
    Closed: ($) => $.evolve({ openCard: null }),
    OpenedAdd: ($, { container }) => $.evolve({ addIn: container, draft: "" }),
    ClosedAdd: ($) => $.evolve({ addIn: null, draft: "" }),
    EditedDraft: ($, { value }) => $.evolve({ draft: value }),
    Added: ($) => {
      const title = $.model.draft.trim()
      if (title === "" || $.model.addIn === null) return $.model
      const [status = "todo", lane] = $.model.addIn.split(":")
      const column = COLUMNS.find((c) => c.id === status)
      if (column?.limit !== undefined && $.model.cards.filter((c) => c.status === status).length >= column.limit) {
        return $.evolve({ notice: `${column.title} is at its limit.` })
      }
      const card: Card = {
        id: `FH-${$.model.nextNumber}`,
        title,
        about: "No description yet.",
        label: "Patient app",
        due: "Nov 30",
        done: 0,
        subtasks: 1,
        points: 1,
        owner: "iv",
        status,
        urgent: lane === "urgent"
      }
      // The new card goes to the end of its column.
      const last = $.model.cards.map((c, i) => (c.status === status ? i : -1)).reduce((a, b) => Math.max(a, b), -1)
      const cards = [...$.model.cards]
      cards.splice(last + 1, 0, card)
      return $.evolve({ cards, nextNumber: $.model.nextNumber + 1, draft: "", notice: "" })
    }
  },
  view: (h, model) => {
    const mode = model.mode as Mode
    const cardsIn = (id: string) => model.cards.filter((c) => containerId(mode, c.status, c.urgent) === id)
    const containers: Array<{ readonly id: string; readonly status: string; readonly lane: string | null }> =
      mode === "status"
        ? COLUMNS.map((c) => ({ id: c.id, status: c.id, lane: null }))
        : LANES.flatMap((l) => COLUMNS.map((c) => ({ id: `${c.id}:${l.id}`, status: c.id, lane: l.id as string | null })))
    const value: Record<string, Array<Card>> = {}
    for (const c of containers) value[c.id] = [...cardsIn(c.id)]
    const statusCount = (status: string) => model.cards.filter((c) => c.status === status).length
    const opened = model.cards.find((c) => c.id === model.openCard)
    // The dialog's content stays drawn for the card it showed last while it closes.
    const open = opened ?? model.cards[0]!

    const cardBody = (c: Card) => {
      const tone = LABELS[c.label] ?? "blue"
      return [
        h.div.attr("class", "flex items-center justify-between gap-2 text-xs").children(
          h.span.attr("class", "font-medium tabular-nums text-muted-foreground").children(c.id),
          h.span.attr("class", "flex items-center gap-1.5 text-muted-foreground").children(
            h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", TONE[tone].dot)),
            c.label
          )
        ),
        h.span.attr("class", "text-sm font-medium").children(c.title),
        h.div.attr("class", "flex items-center gap-3 text-xs text-muted-foreground").children(
          h.span.attr("class", "flex items-center gap-1").children(Icon(h, CalendarIcon, { size: 16, className: "size-3.5" }), c.due),
          h.span.attr("class", "flex items-center gap-1 tabular-nums").children(
            Icon(h, ListTreeIcon, { size: 16, className: "size-3.5" }),
            `${c.done}/${c.subtasks}`
          ),
          h.span.attr("class", "rounded-full border border-border px-1.5 tabular-nums").children(`${c.points} pt`),
          Initials(h, PEOPLE[c.owner]!, { className: "ml-auto", label: false })
        )
      ]
    }

    const CARD_CLASS =
      "flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-left shadow-xs outline-none touch-manipulation focus-visible:ring-2 focus-visible:ring-ring"

    const addControl = (id: string, status: string) => {
      const column = COLUMNS.find((c) => c.id === status)!
      if (model.addIn !== id) {
        return Button(h, { variant: "ghost", className: "h-9 justify-start gap-2 px-3 text-muted-foreground" })
          .key(`add-${id}`)
          .attr("type", "button")
          .on("click", Message.OpenedAdd({ container: id }))
          .children(Icon(h, PlusIcon, { size: 16 }), "Add card", h.span.attr("class", "sr-only").children(` to ${column.title}`))
      }
      const full = column.limit !== undefined && statusCount(status) >= column.limit
      return h.form
        .key(`form-${id}`)
        .attr("class", "flex flex-col gap-2 px-1")
        .on("submit", Message.Added(), { preventDefault: true })
        .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.ClosedAdd() : undefined))
        .children(
          Input(h)
            .attr("aria-label", `New card in ${column.title}`)
            .attr("placeholder", "Card title")
            .attr("autocomplete", "off")
            .value(model.draft)
            .on("input", ({ value }: { readonly value: string }) => Message.EditedDraft({ value })),
          full ? h.p.key("full").attr("class", "text-xs text-red-400").children(`${column.title} is at its limit.`) : "",
          h.div.attr("class", "flex justify-end gap-2").children(
            Button(h, { variant: "ghost", size: "sm" }).attr("type", "button").on("click", Message.ClosedAdd()).children("Close"),
            Button(h, { size: "sm", disabled: full || model.draft.trim() === "" }).attr("type", "submit").children("Add card")
          )
        )
    }

    const chip = (c: (typeof COLUMNS)[number]) => {
      const n = statusCount(c.id)
      const tone = c.limit === undefined || n < c.limit
        ? "border-border text-muted-foreground"
        : n === c.limit
          ? "border-amber-400/50 text-amber-400"
          : "border-red-400/60 text-red-400"
      return h.span
        .attr("class", cn("rounded-full border px-1.5 text-xs tabular-nums", tone))
        .attr("title", c.limit === undefined ? undefined : `Limit ${c.limit}`)
        .children(c.limit === undefined ? String(n) : `${n} of ${c.limit}`)
    }

    const board = Kanban(h, {
      key: "kanban-board",
      value,
      restoreOnCancel: true,
      getItemValue: (c: Card) => c.id,
      onValueChange: (next) =>
        Message.Dragged({ layout: Object.entries(next).map(([id, cards]) => ({ id, ids: cards.map((c) => c.id) })) }),
      onValueCommit: (next, meta) =>
        Message.Dropped({
          layout: Object.entries(next).map(([id, cards]) => ({ id, ids: cards.map((c) => c.id) })),
          previous: Object.entries(meta.previousValue).map(([id, cards]) => ({ id, ids: cards.map((c) => c.id) }))
        }),
      view: (k) => {
        const column = (c: (typeof containers)[number]) => {
          const cards = cardsIn(c.id)
          const spec = COLUMNS.find((x) => x.id === c.status)!
          const over = spec.limit !== undefined && statusCount(c.status) > spec.limit
          return k.column({ value: c.id, className: "min-w-0 gap-2" }).key(`col-${c.id}`).children(
            k
              .columnContent({
                value: c.id,
                element: h.div.attr("role", "list").attr("aria-label", `${spec.title}${c.lane === null ? "" : `, ${c.lane === "urgent" ? "Urgent" : "Everything else"}`}`) as any,
                className: cn(
                  "min-h-14 rounded-xl border border-dashed p-1 transition-colors",
                  over ? "border-red-400/60" : mode === "lanes" && cards.length === 0 ? "border-border" : "border-transparent"
                )
              })
              .children(
                cards.map((card) =>
                  k
                    .item({ value: card.id, handle: true, className: CARD_CLASS })
                    .key(card.id)
                    .attr("aria-label", cardLabel(card))
                    .attr("aria-haspopup", "dialog")
                    .on("click", Message.Opened({ id: card.id }))
                    // Enter opens the card; the drag engine skips an Enter that was handled here.
                    .on("keydown", ({ key }: { readonly key: string }) => (key === "Enter" ? Message.Opened({ id: card.id }) : undefined), {
                      preventDefault: true
                    })
                    .children(cardBody(card))
                )
              ),
            addControl(c.id, c.status)
          )
        }

        const heads = COLUMNS.map((c) =>
          h.h3
            .key(`head-${c.id}`)
            .attr("class", "flex items-center justify-between gap-2 px-1 text-sm font-medium")
            .children(c.title, chip(c))
        )

        const body = mode === "status"
          ? containers.map(column)
          : LANES.flatMap((lane) => [
            h.div
              .key(`lane-${lane.id}`)
              .attr("class", "col-span-4 mt-1 border-t border-border pt-2 text-xs text-muted-foreground")
              .children(lane.title),
            ...containers.filter((c) => c.lane === lane.id).map(column)
          ])

        return k.root().children(
          k
            .board({ className: "min-w-224 grid-cols-4 gap-x-3 gap-y-2 p-4 sm:grid-cols-4 auto-rows-auto" })
            .children(heads, body),
          k.overlay(({ value: id, parts }) => {
            const card = model.cards.find((c) => c.id === id)
            return card === undefined ? "" : parts.item({ value: id, handle: true, className: CARD_CLASS }).children(cardBody(card))
          })
        )
      }
    })

    const dialog = Dialog(h, {
      key: "kanban-card-dialog",
      open: opened !== undefined,
      onOpenChange: (next) => (next ? undefined : Message.Closed()),
      view: (d) =>
        h.div.attr("class", "contents").children(
          d.content({ className: "sm:max-w-lg" })?.children(
            h.div.attr("class", "flex flex-col gap-1.5 pr-6").children(
              d.title().children(open.title),
              d.description().children(open.about)
            ),
            h.dl.attr("class", "grid grid-cols-2 gap-x-6 gap-y-3 text-sm").children(
              ...(
                [
                  ["Reference", open.id],
                  ["Column", COLUMNS.find((c) => c.id === open.status)!.title],
                  ["Label", open.label],
                  ["Due", open.due],
                  ["Subtasks", `${open.done} of ${open.subtasks} done`]
                ] as ReadonlyArray<readonly [string, string]>
              ).map(([term, text]) =>
                h.div.key(`d-${term}`).children(
                  h.dt.attr("class", "text-xs text-muted-foreground").children(term),
                  h.dd.attr("class", "font-medium").children(text)
                )
              ),
              h.div.key("d-owner").children(
                h.dt.attr("class", "text-xs text-muted-foreground").children("Owner"),
                h.dd.attr("class", "flex items-center gap-2 font-medium").children(Initials(h, PEOPLE[open.owner]!, { label: false }), PEOPLE[open.owner]!.name)
              )
            )
          ) ?? ""
        ) as any
    })

    return h.section
      .attr("aria-label", "Clinic app board")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .children(
        h.header.attr("class", "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
          h.h2.attr("class", "flex items-baseline gap-2 text-base font-semibold").children(
            "Clinic app board",
            h.span.attr("class", "text-sm font-normal tabular-nums text-muted-foreground").children(RollingNumber(h, { key: "card-count", text: String(model.cards.length) }), " cards"),
            model.notice === ""
              ? ""
              : h.span.key("notice").attr("class", "text-xs font-normal text-red-400").attr("role", "status").children(model.notice)
          ),
          PillSwitch(h, {
            key: "kanban-board-mode",
            label: "Group cards by",
            value: model.mode,
            options: [
              { value: "status", label: "Status" },
              { value: "lanes", label: "Swimlanes" }
            ],
            onChange: (value) => Message.SwitchedMode({ mode: value })
          })
        ),
        h.div.attr("class", "relative overflow-x-auto").children(board),
        dialog
      )
  }
})
