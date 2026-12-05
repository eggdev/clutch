// Search results: search a clinic workspace, narrow the results by type and
// team, and read the chosen result beside the list.
import { Component, Mount, UiSchema } from "effect/ui"
import { Effect, Schema, Stream } from "effect"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { ToggleGroup } from "@/components/ui/toggle-group"
import { FileText, Icon, Search, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { ClockIcon, FolderIcon, UsersIcon, highlight } from "./_clinic-ui"
import { RollingNumber } from "./_roll"

type Kind = "doc" | "person" | "file"
type Team = "Front desk" | "Clinical" | "Billing" | "Operations"

interface Item {
  readonly id: string
  readonly kind: Kind
  readonly title: string
  readonly blurb: string
  readonly body: string
  readonly path: string
  readonly who: string
  readonly editor: string
  readonly days: number
  readonly team: Team
}

const ITEMS: ReadonlyArray<Item> = [
  { id: "d1", kind: "doc", title: "No-show policy for all clinics", blurb: "Patients who miss two booked visits in a quarter are asked to pay a deposit.", body: "We ask a deposit only after a second missed visit in the same quarter. The front desk sends a friendly note after the first. Deposits are refunded at the next visit.", path: "Handbook / Bookings", who: "Ines Moreau", editor: "Ines Moreau", days: 2, team: "Front desk" },
  { id: "d2", kind: "doc", title: "Reminder texts: timing and wording", blurb: "Reminders go out 48 hours and 2 hours before each visit, with a link to rebook.", body: "Two reminders per booking. The first goes 48 hours before and offers a rebook link. The second goes 2 hours before and gives the room and the practitioner.", path: "Handbook / Patients", who: "Ola Nwosu", editor: "Ola Nwosu", days: 5, team: "Front desk" },
  { id: "d3", kind: "doc", title: "Room booking rules at Harbour Street", blurb: "Treatment rooms 1 to 4 can be booked by any practitioner; room 5 is for minor surgery.", body: "Rooms 1 to 4 are shared. Room 5 needs a surgery booking and a cleaning slot after each use. Book rooms at least a day ahead for group sessions.", path: "Clinics / Harbour Street", who: "Mateo Ruiz", editor: "Mateo Ruiz", days: 12, team: "Operations" },
  { id: "d4", kind: "doc", title: "Holiday rota, December", blurb: "Each clinic keeps one practitioner and one front desk person on every weekday.", body: "Ask for leave by the first of the month. The clinic manager confirms the rota a week before the holiday starts, and swaps are agreed in the team channel.", path: "Team / Rotas", who: "Grace Holm", editor: "Grace Holm", days: 1, team: "Operations" },
  { id: "d5", kind: "doc", title: "Card refunds and deposits", blurb: "Refund a deposit from the visit page; the money is back on the card in three to five days.", body: "Open the visit, choose Refund deposit and pick a reason. Refunds over $200 need a second approval from the billing lead.", path: "Handbook / Billing", who: "Ines Moreau", editor: "Ines Moreau", days: 8, team: "Billing" },
  { id: "d6", kind: "doc", title: "New patient form, adult version", blurb: "The form asks for allergies, current medicines and a contact for emergencies.", body: "Patients fill the form before a first visit. The practitioner reads the allergies and medicines before the patient comes in.", path: "Forms", who: "Dr Lena Brandt", editor: "Dr Lena Brandt", days: 21, team: "Clinical" },
  { id: "p1", kind: "person", title: "Dr Lena Brandt", blurb: "Physiotherapist at Harbour Street and Orchard Road, books in 40 minute visits.", body: "Lena sees patients on Monday to Thursday and keeps Friday for the new patient forms.", path: "People / Clinical", who: "Grace Holm", editor: "Grace Holm", days: 28, team: "Clinical" },
  { id: "p2", kind: "person", title: "Ines Moreau", blurb: "Billing lead. Approves refunds over $200 and owns the no-show policy.", body: "Ines closes the books on the first working day of each month and answers billing questions from the clinics.", path: "People / Billing", who: "Grace Holm", editor: "Grace Holm", days: 42, team: "Billing" },
  { id: "p3", kind: "person", title: "Ola Nwosu", blurb: "Front desk at Northgate. Writes the reminder texts and the booking page notes.", body: "Ola runs the Northgate front desk mornings and keeps the reminder wording up to date.", path: "People / Front desk", who: "Grace Holm", editor: "Grace Holm", days: 14, team: "Front desk" },
  { id: "p4", kind: "person", title: "Mateo Ruiz", blurb: "Operations at Harbour Street. Looks after rooms, equipment and the cleaning rota.", body: "Mateo orders supplies on Tuesdays and walks every treatment room before the clinic opens.", path: "People / Operations", who: "Grace Holm", editor: "Grace Holm", days: 60, team: "Operations" },
  { id: "f1", kind: "file", title: "reminder-text-results-october.csv", blurb: "Replies and rebookings for every reminder text sent in October.", body: "4,812 reminder texts, 612 rebookings, 9.2% fewer no-shows than September. One row per text.", path: "Files / Reports", who: "Ola Nwosu", editor: "Ola Nwosu", days: 3, team: "Front desk" },
  { id: "f2", kind: "file", title: "room-plan-harbour-street.pdf", blurb: "Floor plan with the five treatment rooms and the waiting area.", body: "One page, drawn to scale, with the fire exits and the cleaning cupboard marked.", path: "Files / Clinics", who: "Mateo Ruiz", editor: "Mateo Ruiz", days: 90, team: "Operations" },
  { id: "f3", kind: "file", title: "deposit-refunds-q3.xlsx", blurb: "Every deposit refunded in the third quarter, with the reason and who approved it.", body: "212 refunds worth $18,400 in total. One sheet per month, with a summary tab for the billing lead.", path: "Files / Billing", who: "Ines Moreau", editor: "Ines Moreau", days: 28, team: "Billing" },
  { id: "f4", kind: "file", title: "new-patient-form-child.pdf", blurb: "The children's version of the new patient form, with a section for the parent.", body: "Two pages. The parent signs the second page and lists any allergies the child has.", path: "Files / Forms", who: "Dr Lena Brandt", editor: "Dr Lena Brandt", days: 42, team: "Clinical" }
]

const KINDS: ReadonlyArray<{ readonly id: Kind; readonly label: string; readonly noun: string; readonly open: string }> = [
  { id: "doc", label: "Documents", noun: "Document", open: "Open" },
  { id: "person", label: "People", noun: "Person", open: "Open profile" },
  { id: "file", label: "Files", noun: "File", open: "Open" }
]
const TEAMS: ReadonlyArray<Team> = ["Front desk", "Clinical", "Billing", "Operations"]
const SORTS = [
  { value: "best", label: "Best match" },
  { value: "newest", label: "Newest" },
  { value: "az", label: "A to Z" }
] as const

const RECENT = ["no-show policy", "room booking", "Dr Brandt"]
const SUGGESTED = ["reminder texts", "holiday rota", "new patient form", "card refunds"]
const SUGGESTIONS = [...RECENT.map((text) => ({ text, label: "Recent" })), ...SUGGESTED.map((text) => ({ text, label: "Suggested" }))]

const age = (days: number) =>
  days === 0 ? "today" : days === 1 ? "yesterday" : days < 14 ? `${days} days ago` : days < 56 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30)} months ago`

interface Filters {
  readonly query: string
  readonly types: ReadonlyArray<string>
  readonly teams: ReadonlyArray<string>
  readonly sort: string
}

const matchScore = (item: Item, query: string): number => {
  const q = query.trim().toLowerCase()
  if (q === "") return 1
  const title = item.title.toLowerCase().includes(q) ? 3 : 0
  const rest = item.blurb.toLowerCase().includes(q) || item.body.toLowerCase().includes(q) ? 1 : 0
  return title + rest
}

const pass = (f: Filters, skip: "types" | "teams" | null) => (item: Item) =>
  matchScore(item, f.query) > 0 &&
  (skip === "types" || f.types.length === 0 || f.types.includes(item.kind)) &&
  (skip === "teams" || f.teams.length === 0 || f.teams.includes(item.team))

const search = (f: Filters): ReadonlyArray<Item> => {
  const hits = ITEMS.filter(pass(f, null))
  const order = (i: Item) => ITEMS.indexOf(i)
  if (f.sort === "newest") return [...hits].sort((a, b) => a.days - b.days || order(a) - order(b))
  if (f.sort === "az") return [...hits].sort((a, b) => a.title.localeCompare(b.title))
  return [...hits].sort((a, b) => matchScore(b, f.query) - matchScore(a, f.query) || order(a) - order(b))
}

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Focused: {},
  Blurred: {},
  MovedSuggestion: { delta: Schema.Number },
  PickedSuggestion: { text: Schema.String },
  ToggledType: { id: Schema.String, on: Schema.Boolean },
  ToggledTeam: { id: Schema.String, on: Schema.Boolean },
  SetSort: { value: Schema.String },
  Selected: { id: Schema.String },
  MovedSelection: { to: Schema.String },
  Opened: { id: Schema.String }
})

/** "/" focuses the search box, as on the showcase. */
const SlashFocus = Mount.make("SearchResultsSlash", { args: {} }, (node: unknown, _args, changes) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLElement)) {
      yield* Stream.runDrain(changes)
      return Component.noop
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))) return
      const input = node.querySelector("input")
      if (!input) return
      event.preventDefault()
      input.focus()
    }
    document.addEventListener("keydown", onKey)
    yield* Effect.addFinalizer(() => Effect.sync(() => document.removeEventListener("keydown", onKey)))
    // Keep the scope open (and the listener attached) until the element goes away.
    yield* Stream.runDrain(changes)
    return Component.noop
  }).pipe(Effect.scoped)
)

export const SearchResults = Html.component({
  name: "SearchResultsBlock",
  model: Schema.Struct({
    query: Schema.String,
    types: Schema.Array(Schema.String),
    teams: Schema.Array(Schema.String),
    sort: Schema.String,
    selected: Schema.String,
    focused: Schema.Boolean,
    suggest: Schema.Number,
    opened: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ query: "reminder", types: [], teams: [], sort: "best", selected: "d2", focused: false, suggest: -1, opened: "" }),
  update: {
    Typed: ($, { value }) => $.evolve({ query: value, suggest: -1, selected: "" }),
    Cleared: ($) => $.evolve({ query: "", selected: "", suggest: -1 }),
    Focused: ($) => $.evolve({ focused: true }),
    Blurred: ($) => $.evolve({ focused: false, suggest: -1 }),
    MovedSuggestion: ($, { delta }) =>
      $.evolve({ suggest: (($.model.suggest + delta + 1 + SUGGESTIONS.length + 1) % (SUGGESTIONS.length + 1)) - 1 }),
    PickedSuggestion: ($, { text }) => $.evolve({ query: text, selected: "", suggest: -1, focused: false }),
    ToggledType: ($, { id, on }) =>
      $.evolve({ types: on ? [...$.model.types, id] : $.model.types.filter((t) => t !== id), selected: "" }),
    ToggledTeam: ($, { id, on }) =>
      $.evolve({ teams: on ? [...$.model.teams, id] : $.model.teams.filter((t) => t !== id), selected: "" }),
    SetSort: ($, { value }) => $.evolve({ sort: value }),
    Selected: ($, { id }) => $.evolve({ selected: id }),
    MovedSelection: ($, { to }) => $.evolve({ selected: to }),
    Opened: ($, { id }) => $.evolve({ opened: id })
  },
  view: (h, model) => {
    const filters: Filters = { query: model.query, types: model.types, teams: model.teams, sort: model.sort }
    const results = search(filters)
    const active = results.find((r) => r.id === model.selected) ?? results[0]
    const typeCount = (k: Kind) => ITEMS.filter(pass(filters, "types")).filter((i) => i.kind === k).length
    const teamCount = (t: Team) => ITEMS.filter(pass(filters, "teams")).filter((i) => i.team === t).length
    const suggesting = model.focused && model.query === ""
    const optionId = (id: string) => `search-result-${id}`

    const move = (key: string): string | undefined => {
      if (results.length === 0) return undefined
      const i = Math.max(0, results.findIndex((r) => r.id === active?.id))
      if (key === "ArrowDown") return results[Math.min(results.length - 1, i + 1)]!.id
      if (key === "ArrowUp") return results[Math.max(0, i - 1)]!.id
      if (key === "Home") return results[0]!.id
      if (key === "End") return results[results.length - 1]!.id
      return undefined
    }

    const facet = (keyPrefix: string, label: string, count: number, checked: boolean, onChange: (on: boolean) => typeof Message.Type) => {
      const id = `${keyPrefix}`
      return h.div.key(id).children(
        h.label
          .attr("for", id)
          .attr("class", cn("group relative isolate flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", count === 0 && !checked && "text-muted-foreground"))
          .children(
            h.span.attr("aria-hidden", "true").attr("class", "absolute inset-0 -z-10 rounded-lg group-hover:bg-muted/50"),
            Checkbox(h, { key: id, id, checked, onCheckedChange: onChange }),
            h.span.attr("class", "min-w-0 flex-1 truncate").children(label),
            h.span.attr("class", "text-xs tabular-nums text-muted-foreground").children(RollingNumber(h, { key: `facet-${keyPrefix}-${label}`, text: String(count) }), h.span.attr("class", "sr-only").children(count === 1 ? " result" : " results"))
          )
      )
    }

    const sidebar = h.aside.attr("aria-label", "Filters").attr("class", "grid grid-cols-2 gap-4 border-b border-border p-4 @3xl:flex @3xl:flex-col @3xl:border-b-0 @3xl:border-r").children(
      h.fieldset.attr("class", "flex min-w-0 flex-col gap-0.5").children(
        h.legend.attr("class", "mb-1 px-2 text-xs font-medium text-muted-foreground").children("Type"),
        KINDS.map((k) => facet(`search-type-${k.id}`, k.label, typeCount(k.id), model.types.includes(k.id), (on) => Message.ToggledType({ id: k.id, on })))
      ),
      h.fieldset.attr("class", "flex min-w-0 flex-col gap-0.5").children(
        h.legend.attr("class", "mb-1 px-2 text-xs font-medium text-muted-foreground").children("Team"),
        TEAMS.map((t) => facet(`search-team-${t.replace(" ", "-").toLowerCase()}`, t, teamCount(t), model.teams.includes(t), (on) => Message.ToggledTeam({ id: t, on })))
      )
    )

    const kindIcon = (k: Kind) =>
      k === "doc"
        ? Icon(h, FileText, { size: 16, className: "text-sky-400" })
        : k === "person"
        ? Icon(h, UsersIcon, { size: 16, className: "text-emerald-400" })
        : Icon(h, FolderIcon, { size: 16, className: "text-violet-400" })

    const resultRow = (item: Item) => {
      const on = item.id === active?.id
      return h.li
        .key(item.id)
        .attr("id", optionId(item.id))
        .attr("role", "option")
        .attr("aria-selected", on ? "true" : "false")
        .attr("class", "relative isolate flex cursor-pointer gap-3 rounded-xl px-3 py-3")
        .on("click", Message.Selected({ id: item.id }))
        .children(
          on ? h.span.key("sel").attr("aria-hidden", "true").attr("class", "absolute inset-0 -z-10 rounded-xl bg-muted") : "",
          h.span.attr("class", "mt-0.5 shrink-0").children(kindIcon(item.kind)),
          h.span.attr("class", "flex min-w-0 flex-col gap-0.5").children(
            h.span.attr("class", "truncate text-sm font-medium").children(highlight(h, item.title, model.query, `t-${item.id}`)),
            h.span.attr("class", "line-clamp-2 text-sm text-muted-foreground").children(highlight(h, item.blurb, model.query, `b-${item.id}`)),
            h.span.attr("class", "truncate text-xs text-muted-foreground").children(`${item.path}. ${item.who}, ${age(item.days)}`)
          )
        )
    }

    const list = h.div.attr("class", "min-w-0").children(
      h.div.attr("class", "flex flex-wrap items-center justify-between gap-3 px-4 pt-3").children(
        h.p.attr("class", "text-sm text-muted-foreground").attr("role", "status").children(
          h.span.attr("class", "font-medium text-foreground").children(RollingNumber(h, { key: "result-count", text: String(results.length) })),
          ` ${results.length === 1 ? "result" : "results"}`
        ),
        ToggleGroup(h, {
          key: "search-sort",
          type: "single",
          value: model.sort,
          onValueChange: (v) => (v === "" || Array.isArray(v) ? undefined : Message.SetSort({ value: v })),
          className: "rounded-full border-0 bg-muted [&_button>div]:rounded-full",
          attrs: { "aria-label": "Sort results" },
          view: (g) => g.root().children(SORTS.map((s) => g.item(s.value, { className: "min-h-9 rounded-full px-4 py-2 text-sm" }).children(s.label)))
        })
      ),
      results.length === 0
        ? h.div.key("empty").attr("class", "flex flex-col items-center gap-1 px-4 py-16 text-center").children(
          h.p.attr("class", "text-sm font-medium").children(`No results for “${model.query.trim()}”`),
          h.p.attr("class", "text-sm text-muted-foreground").children("Try fewer words, or clear a filter.")
        )
        : h.div.key("list").attr("class", "p-2").children(
          h.ul
            .attr("role", "listbox")
            .attr("aria-label", "Results")
            .attr("tabindex", "0")
            .attr("aria-activedescendant", active ? optionId(active.id) : undefined)
            .attr("class", "flex flex-col rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring")
            .on("keydown", ({ key }: { readonly key: string }) => {
              const to = move(key)
              return to === undefined ? undefined : Message.MovedSelection({ to })
            }, { preventDefault: false })
            .children(results.map(resultRow))
        )
    )

    const kind = active ? KINDS.find((k) => k.id === active.kind)! : undefined
    const preview = active && kind
      ? h.div.key("preview").attr("class", "border-t border-border @3xl:col-span-2 @5xl:col-span-1 @5xl:border-l @5xl:border-t-0").children(
        h.article.attr("aria-label", `Preview of ${active.title}`).attr("class", "flex flex-col gap-3 p-5").children(
          h.span.attr("class", "flex items-center gap-2 text-xs text-muted-foreground").children(
            kind.id === "doc" ? Icon(h, FileText, { size: 14 }) : kind.id === "person" ? Icon(h, UsersIcon, { size: 14 }) : Icon(h, FolderIcon, { size: 14 }),
            `${kind.noun} in ${active.path}`
          ),
          h.h3.attr("class", "break-words text-base font-semibold").children(highlight(h, active.title, model.query, "pt")),
          h.p.attr("class", "text-sm leading-relaxed").children(highlight(h, active.body, model.query, "pb")),
          h.p.attr("class", "text-xs text-muted-foreground").children(`${active.team}. Edited by ${active.editor} ${age(active.days)}.`),
          h.div.attr("class", "flex items-center gap-3").children(
            Button(h, { variant: "outline", size: "sm", className: "h-9 self-start px-3 text-sm font-semibold text-foreground" })
              .on("click", Message.Opened({ id: active.id }))
              .children(kind.open),
            model.opened === active.id
              ? h.span.attr("role", "status").attr("class", "text-xs text-muted-foreground").children("Opened.")
              : ""
          )
        )
      )
      : ""

    const suggestions = suggesting
      ? h.ul
        .key("suggestions")
        .attr("role", "listbox")
        .attr("id", "search-suggestions")
        .attr("aria-label", "Searches")
        .attr("class", "absolute inset-x-0 top-full z-20 mt-1 flex flex-col gap-0.5 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg backdrop-blur-md")
        .children(
          SUGGESTIONS.map((s, i) =>
            h.li
              .key(`s-${i}`)
              .attr("id", `search-suggestion-${i}`)
              .attr("role", "option")
              .attr("aria-selected", model.suggest === i ? "true" : "false")
              .attr("class", cn("flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm", model.suggest === i ? "bg-muted" : "hover:bg-muted/60"))
              // Pick on mousedown: the input would lose focus (and close the list) before a click lands.
              .on("mousedown", Message.PickedSuggestion({ text: s.text }), { preventDefault: true })
              .children(
                i < RECENT.length ? Icon(h, ClockIcon, { size: 16, className: "text-muted-foreground" }) : Icon(h, Search, { size: 16, className: "text-muted-foreground" }),
                h.span.attr("class", "flex-1").children(s.text),
                h.span.attr("class", "text-xs text-muted-foreground").children(s.label)
              )
          )
        )
      : ""

    return Card(h, { className: "w-full overflow-hidden rounded-2xl @container" })
      .attr("aria-label", "Search Fernhill")
      .onMount(SlashFocus({}))
      .children(
        h.div.attr("class", "flex flex-col gap-3 border-b border-border px-5 py-4").children(
          h.h2.attr("class", "text-base font-semibold").children("Search Fernhill"),
          h.div.attr("class", "relative flex items-center gap-2").children(
            Icon(h, Search, { size: 16, className: "shrink-0 text-muted-foreground" }),
            h.div.attr("class", "relative flex-1").children(
              Input(h, { className: "h-10 border-transparent bg-background text-base" })
                .attr("type", "search")
                .attr("role", "combobox")
                .attr("aria-label", "Search documents, people and files")
                .attr("aria-expanded", suggesting ? "true" : "false")
                .attr("aria-controls", suggesting ? "search-suggestions" : undefined)
                .attr("aria-activedescendant", suggesting && model.suggest >= 0 ? `search-suggestion-${model.suggest}` : undefined)
                .attr("autocomplete", "off")
                .attr("spellcheck", "false")
                .attr("placeholder", "Search documents, people and files")
                .value(model.query)
                .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
                .on("focus", Message.Focused())
                .on("blur", Message.Blurred())
                .on("keydown", ({ key }: { readonly key: string }) => {
                  if (suggesting) {
                    if (key === "ArrowDown") return Message.MovedSuggestion({ delta: 1 })
                    if (key === "ArrowUp") return Message.MovedSuggestion({ delta: -1 })
                    if (key === "Enter" && model.suggest >= 0) return Message.PickedSuggestion({ text: SUGGESTIONS[model.suggest]!.text })
                    return undefined
                  }
                  if (key === "Escape" && model.query !== "") return Message.Cleared()
                  return undefined
                }),
              suggestions
            ),
            h.span.attr("class", "flex w-9 shrink-0 items-center justify-center").children(
              model.query === ""
                ? h.kbd.key("slash").attr("aria-hidden", "true").attr("class", "rounded border border-border px-1.5 text-xs text-muted-foreground").children("/")
                : Button(h, { variant: "ghost", size: "icon-sm" }).key("clear").attr("aria-label", "Clear search").on("click", Message.Cleared()).children(Icon(h, X, { size: 16 }))
            )
          )
        ),
        h.div.attr("class", "grid @3xl:grid-cols-[13rem_1fr] @5xl:grid-cols-[13rem_1fr_19rem]").children(sidebar, list, preview)
      )
  }
})
