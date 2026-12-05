// Invoice studio: edit an invoice's lines and tax rate, watch the totals
// update, and save the draft. Money is computed in whole cents.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Check, Icon, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { Trash2Icon } from "./_plans-icons"

const Line = Schema.Struct({ id: Schema.Number, desc: Schema.String, qty: Schema.String, rate: Schema.String })
type Line = typeof Line.Type

const TAX_RATES = [0, 0.05, 0.085] as const

const initialLines: ReadonlyArray<Line> = [
  { id: 1, desc: "Fernhill clinic plan, 4 practitioners, November", qty: "4", rate: "39" },
  { id: 2, desc: "Booking page set-up and room import", qty: "1", rate: "250" },
  { id: 3, desc: "Appointment reminder texts", qty: "1200", rate: "0.04" }
]
const initialNote = "Thank you for booking with Fernhill. Payment is due within 30 days by bank transfer."

const num = (text: string): number => {
  const n = Number.parseFloat(text)
  return Number.isFinite(n) && n > 0 ? n : 0
}
const toCents = (n: number) => Math.round(n * 100 + Number.EPSILON)
const lineCents = (l: Line) => toCents(num(l.qty) * num(l.rate))
const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100)
const pct = (rate: number) => `${Number((rate * 100).toFixed(2))}%`

const Message = UiSchema.TaggedEnum({
  EditedLine: { id: Schema.Number, field: Schema.Literals(["desc", "qty", "rate"]), value: Schema.String },
  RemovedLine: { id: Schema.Number },
  AddedLine: {},
  PickedTax: { rate: Schema.Number },
  EditedNote: { value: Schema.String },
  Saved: {},
  Discarded: {}
})

const snapshot = (m: { lines: ReadonlyArray<Line>; taxRate: number; note: string }) =>
  JSON.stringify({ lines: m.lines, taxRate: m.taxRate, note: m.note })

const initialSnapshot = snapshot({ lines: initialLines, taxRate: 0.085, note: initialNote })

export const InvoiceStudio = Html.component({
  name: "InvoiceStudioBlock",
  model: Schema.Struct({
    lines: Schema.Array(Line),
    nextId: Schema.Number,
    taxRate: Schema.Number,
    note: Schema.String,
    saved: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ lines: initialLines, nextId: 4, taxRate: 0.085, note: initialNote, saved: initialSnapshot }),
  update: {
    EditedLine: ($, { id, field, value }) =>
      $.evolve({ lines: $.model.lines.map((l) => (l.id === id ? { ...l, [field]: value } : l)) }),
    RemovedLine: ($, { id }) => $.evolve({ lines: $.model.lines.filter((l) => l.id !== id) }),
    AddedLine: ($) =>
      $.evolve({
        lines: [...$.model.lines, { id: $.model.nextId, desc: "", qty: "1", rate: "0" }],
        nextId: $.model.nextId + 1
      }),
    PickedTax: ($, { rate }) => $.evolve({ taxRate: rate }),
    EditedNote: ($, { value }) => $.evolve({ note: value }),
    Saved: ($) => $.evolve({ saved: snapshot($.model) }),
    Discarded: ($) => {
      const saved = JSON.parse($.model.saved) as { lines: Array<Line>; taxRate: number; note: string }
      return $.evolve({ lines: saved.lines, taxRate: saved.taxRate, note: saved.note })
    }
  },
  view: (h, model) => {
    const dirty = snapshot(model) !== model.saved
    const subtotal = model.lines.reduce((sum, l) => sum + lineCents(l), 0)
    const tax = Math.round(subtotal * model.taxRate)
    const total = subtotal + tax

    const field = (l: Line, index: number, key: "desc" | "qty" | "rate", label: string, className: string) =>
      Input(h, { className: cn("border-transparent bg-background", className) })
        .attr("aria-label", `${label}, line ${index + 1}`)
        .attr("autocomplete", "off")
        .attr("inputmode", key === "desc" ? undefined : "decimal")
        .value(l[key])
        .on("input", ({ value }: { readonly value: string }) => Message.EditedLine({ id: l.id, field: key, value }))

    const headCell = (text: string, className: string) =>
      h.span.attr("class", cn("text-xs text-muted-foreground", className)).children(text)

    const address = (label: string, name: string, line: string) =>
      h.div.attr("class", "flex flex-col text-sm").children(
        h.span.attr("class", "text-xs text-muted-foreground").children(label),
        h.span.attr("class", "font-medium text-foreground").children(name),
        h.span.attr("class", "text-muted-foreground").children(line)
      )

    return Card(h, { className: "w-full" }).attr("aria-label", "Invoice studio").children(
      h.div.attr("class", "flex items-start justify-between border-b border-border px-5 py-4").children(
        h.div.children(
          h.h2.attr("class", "text-sm font-semibold text-foreground").children("Fernhill"),
          h.p.attr("class", "text-sm text-muted-foreground").children("Invoice FH-2026-118")
        ),
        h.dl.attr("class", "grid grid-cols-[auto_auto] gap-x-3 text-sm").children(
          h.dt.attr("class", "text-right text-muted-foreground").children("Issued"),
          h.dd.attr("class", "text-foreground").children("Nov 3, 2026"),
          h.dt.attr("class", "text-right text-muted-foreground").children("Due"),
          h.dd.attr("class", "text-foreground").children("Dec 3, 2026")
        )
      ),
      h.div.attr("class", "px-5 pb-6 pt-6").children(
        h.div.attr("class", "flex items-end justify-between gap-6").children(
          h.h3.attr("class", "text-4xl font-semibold leading-none tracking-tight text-foreground").children("Invoice"),
          h.div.attr("class", "flex gap-8").children(
            address("From", "Fernhill Scheduling", "18 Tanner Row, Leeds"),
            address("Bill to", "Harbour Street Physio", "4 Quayside, Whitby")
          )
        ),
        h.div.attr("class", "mt-8").children(
          h.div.attr("class", "flex items-center gap-2 pb-2").attr("aria-hidden", "true").children(
            headCell("Work", "flex-1"),
            headCell("Qty", "w-[4.5rem] pr-3 text-right"),
            headCell("Rate", "w-[7.5rem] pr-3 text-right"),
            headCell("Amount", "w-[5.5rem] text-right"),
            h.span.attr("class", "w-8")
          ),
          h.ul.attr("class", "border-t border-border").children(
            model.lines.map((l, i) =>
              h.li
                .key(`line-${l.id}`)
                .attr("class", "flex items-center gap-2 border-b border-border py-2")
                .children(
                  field(l, i, "desc", "Description", "h-9 flex-1 text-base"),
                  field(l, i, "qty", "Quantity", "h-9 w-[4.5rem] text-right text-base"),
                  h.span.attr("class", "flex w-[7.5rem] items-center gap-2 text-sm text-muted-foreground").children(
                    h.span.attr("aria-hidden", "true").children("$"),
                    field(l, i, "rate", "Rate", "h-9 flex-1 text-right text-base")
                  ),
                  h.span
                    .attr("class", "w-[5.5rem] text-right text-sm font-medium tabular-nums text-foreground")
                    .attr("aria-label", `Amount, line ${i + 1}`)
                    .children(RollingNumber(h, { key: `line-amount-${l.id}`, text: money(lineCents(l)) })),
                  Button(h, { variant: "ghost", size: "icon-sm" })
                    .attr("aria-label", `Remove line ${i + 1}`)
                    .on("click", Message.RemovedLine({ id: l.id }))
                    .children(Icon(h, Trash2Icon, { size: 14 }))
                )
            )
          ),
          Button(h, { variant: "ghost", className: "mt-1 h-9 gap-2 px-0 text-foreground hover:bg-transparent font-semibold" })
            .on("click", Message.AddedLine())
            .children(Icon(h, Plus, { size: 14 }), "Add line item")
        ),
        h.div.attr("class", "mt-5 flex items-start justify-between gap-8").children(
          h.div.attr("class", "flex w-72 flex-col gap-2").children(
            Label(h, { htmlFor: "invoice-studio-note", className: "text-sm font-normal text-muted-foreground" })
              .children("Note to the clinic"),
            Textarea(h, { className: "h-[5.25rem] border-transparent bg-background text-base" })
              .attr("id", "invoice-studio-note")
              .value(model.note)
              .on("input", ({ value }: { readonly value: string }) => Message.EditedNote({ value }))
          ),
          h.dl.attr("class", "flex w-72 flex-col text-sm").children(
            h.div.attr("class", "flex items-center justify-between py-1.5").children(
              h.dt.attr("class", "text-muted-foreground").children("Subtotal"),
              h.dd.attr("class", "tabular-nums text-foreground").children(RollingNumber(h, { key: "subtotal", text: money(subtotal) }))
            ),
            h.div.attr("class", "flex items-center justify-between py-1").children(
              h.dt.attr("class", "text-muted-foreground").children("Tax"),
              h.dd.attr("class", "flex items-center gap-1").children(
                h.div.attr("role", "radiogroup").attr("aria-label", "Tax rate").attr("class", "flex items-center gap-1").children(
                  TAX_RATES.map((rate) => {
                    const on = rate === model.taxRate
                    return h.button
                      .key(`tax-${rate}`)
                      .attr("type", "button")
                      .attr("role", "radio")
                      .attr("aria-checked", on ? "true" : "false")
                      .attr(
                        "class",
                        cn(
                          "h-9 min-w-12 rounded-full px-3 text-sm transition-colors",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          on ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground"
                        )
                      )
                      .on("click", Message.PickedTax({ rate }))
                      .children(pct(rate))
                  })
                ),
                h.span.attr("class", "w-[4.5rem] text-right tabular-nums text-foreground").children(RollingNumber(h, { key: "tax", text: money(tax) }))
              )
            ),
            h.div.attr("class", "mt-4 flex items-center justify-between border-t border-border pt-4").children(
              h.dt.attr("class", "text-sm font-medium text-foreground").children("Total due"),
              h.dd.attr("class", "text-2xl font-semibold tabular-nums text-foreground").attr("aria-live", "polite").children(RollingNumber(h, { key: "total", text: money(total) }))
            )
          )
        )
      ),
      h.div.attr("class", "flex items-center justify-between border-t border-border px-5 py-4").children(
        h.p.attr("class", "flex items-center gap-2 text-sm text-muted-foreground").attr("role", "status").children(
          dirty ? "" : Icon(h, Check, { size: 14, className: "text-success" }),
          dirty ? "Unsaved changes" : "All changes saved"
        ),
        h.div.attr("class", "flex items-center gap-2").children(
          Button(h, { variant: "ghost", disabled: !dirty }).on("click", Message.Discarded()).children("Discard changes"),
          Button(h, { disabled: !dirty }).on("click", Message.Saved()).children("Save draft")
        )
      )
    )
  }
})
