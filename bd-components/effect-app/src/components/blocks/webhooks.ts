// Webhooks: watch each endpoint's deliveries, inspect a payload, and retry a
// failed one. The signature header on every delivery is a real HMAC-SHA-256
// of `timestamp.payload` under the endpoint's secret, computed with
// `crypto.subtle`.
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs } from "@/components/ui/tabs"
import { Icon, LoaderCircle, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheckIcon, TriangleAlertIcon } from "./_account"
import {
  CopyButton,
  FocusOnMount,
  RotateCwIcon,
  StatusPill,
  formatClock,
  hmacSha256Hex,
  toneText,
  underlineTabs
} from "./_devtools"
import { RollingNumber } from "./_roll"

const Delivery = Schema.Struct({
  id: Schema.String,
  event: Schema.String,
  /** 200 for a 2xx answer, 500 for a server error, 0 for a timeout. */
  status: Schema.Number,
  at: Schema.Number,
  ms: Schema.Number,
  attempt: Schema.Number,
  state: Schema.Literals(["ok", "failed", "retrying"]),
  /** A short id the payload's ids are built from. */
  ref: Schema.String,
  /** Set once a delivery was retried by hand. */
  retriedAt: Schema.NullOr(Schema.Number)
})
type Delivery = typeof Delivery.Type

const Endpoint = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.String,
  added: Schema.String,
  addedBy: Schema.String,
  secret: Schema.String,
  apiVersion: Schema.String,
  /** Deliveries answered with 2xx in each hour of the day, 00:00 to 23:00. */
  delivered: Schema.Array(Schema.Number),
  failed: Schema.Array(Schema.Number),
  deliveries: Schema.Array(Delivery)
})
type Endpoint = typeof Endpoint.Type

const DAY_START = Date.UTC(2026, 9, 31)
const at = (hour: number, minute: number) => DAY_START + (hour * 60 + minute) * 60_000
/** When a failed delivery is retried by hand: the clock the retry is stamped with. */
const RETRY_AT = at(16, 58)

/** Spread `total` over `base`'s shape, whole numbers, summing exactly. */
const fit = (base: ReadonlyArray<number>, total: number): ReadonlyArray<number> => {
  const sum = base.reduce((a, b) => a + b, 0)
  const scaled = base.map((n) => Math.round((n * total) / sum))
  const diff = total - scaled.reduce((a, b) => a + b, 0)
  const peak = scaled.indexOf(Math.max(...scaled))
  return scaled.map((n, i) => (i === peak ? n + diff : n))
}

const SHAPE = [4, 5, 4, 5, 5, 4, 4, 12, 10, 16, 9, 13, 14, 11, 15, 11, 10, 16, 12, 15, 5, 5, 5, 6]
const none = (hours: number) => Array.from({ length: hours }, () => 0)
const spike = (spec: Record<number, number>) => none(24).map((_, i) => spec[i] ?? 0)

const initialEndpoints: ReadonlyArray<Endpoint> = [
  {
    id: "desk",
    name: "Front desk board",
    url: "desk.harbour-clinic.example/hooks/fernhill",
    added: "4 March 2026",
    addedBy: "Priya Nair",
    secret: "whsec_test_8d2c41e7b60a3f9a", // Sample value for the demo, not a real secret. gitleaks:allow
    apiVersion: "2026-09-01",
    delivered: SHAPE,
    failed: spike({ 10: 1, 14: 1, 15: 2 }),
    deliveries: [
      { id: "d1", event: "booking.created", status: 200, at: at(16, 42), ms: 182, attempt: 1, state: "ok", ref: "a91x2", retriedAt: null },
      { id: "d2", event: "visit.checked_in", status: 500, at: at(15, 18), ms: 1204, attempt: 3, state: "failed", ref: "d2fro", retriedAt: null },
      { id: "d3", event: "booking.cancelled", status: 200, at: at(15, 3), ms: 164, attempt: 1, state: "ok", ref: "k4m8q", retriedAt: null },
      { id: "d4", event: "booking.created", status: 0, at: at(14, 51), ms: 10000, attempt: 3, state: "failed", ref: "t7w0c", retriedAt: null },
      { id: "d5", event: "patient.updated", status: 200, at: at(13, 27), ms: 97, attempt: 1, state: "ok", ref: "p3n6e", retriedAt: null }
    ]
  },
  {
    id: "billing",
    name: "Billing sync",
    url: "ledger.millane-health.example/v2/events",
    added: "19 May 2026",
    addedBy: "Tom Okafor",
    secret: "whsec_test_41f7e0b9c25d71c4", // Sample value for the demo, not a real secret. gitleaks:allow
    apiVersion: "2026-09-01",
    delivered: fit(SHAPE, 142),
    failed: none(24),
    deliveries: [
      { id: "b1", event: "invoice.paid", status: 200, at: at(16, 5), ms: 121, attempt: 1, state: "ok", ref: "i8h2v", retriedAt: null },
      { id: "b2", event: "invoice.created", status: 200, at: at(14, 40), ms: 98, attempt: 1, state: "ok", ref: "i1c9r", retriedAt: null },
      { id: "b3", event: "payment.refunded", status: 200, at: at(11, 12), ms: 143, attempt: 1, state: "ok", ref: "r5y3j", retriedAt: null }
    ]
  },
  {
    id: "text",
    name: "Text reminders",
    url: "notify.northgate-care.test/fernhill",
    added: "2 July 2026",
    addedBy: "Ana Ruiz",
    secret: "whsec_test_c06a93d1f48e90b2", // Sample value for the demo, not a real secret. gitleaks:allow
    apiVersion: "2026-06-15",
    delivered: fit(SHAPE, 176),
    failed: spike({ 9: 1, 13: 1, 16: 1, 20: 1 }),
    deliveries: [
      { id: "t1", event: "reminder.sent", status: 200, at: at(16, 30), ms: 233, attempt: 1, state: "ok", ref: "m2q7z", retriedAt: null },
      { id: "t2", event: "reminder.sent", status: 500, at: at(15, 55), ms: 876, attempt: 3, state: "failed", ref: "m9u4b", retriedAt: null },
      { id: "t3", event: "reply.received", status: 200, at: at(12, 10), ms: 187, attempt: 1, state: "ok", ref: "x6s1k", retriedAt: null }
    ]
  }
]

const iso = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`

/** What the event carries, by kind. Names and places are sample data. */
const dataFor = (d: Delivery): Record<string, unknown> => {
  const kind = d.event.split(".")[0]
  switch (kind) {
    case "invoice":
    case "payment":
      return { invoice_id: `inv_test_${d.ref}`, amount_cents: 7800, currency: "gbp", clinic: "Mill Lane" }
    case "reminder":
    case "reply":
      return { message_id: `msg_test_${d.ref}`, channel: "sms", booking_id: `bk_test_${d.ref}`, clinic: "Northgate" }
    case "patient":
      return { patient_id: `pt_test_${d.ref}`, changed: ["phone", "preferred_clinic"], clinic: "Harbour Street" }
    default:
      return {
        booking_id: `bk_test_${d.ref}`,
        clinic: "Harbour Street",
        practitioner: "Dr Lena Moss",
        room: "Room 3",
        starts_at: "2026-11-02T09:30:00Z"
      }
  }
}

const payloadText = (e: Endpoint, d: Delivery): string =>
  JSON.stringify({ id: `evt_test_${d.ref}`, type: d.event, created: iso(d.at), api_version: e.apiVersion, data: dataFor(d) }, null, 2)

const stamp = (d: Delivery) => Math.floor((d.retriedAt ?? d.at) / 1000)

const failing = (e: Endpoint) => e.deliveries.filter((d) => d.state === "failed").length
const totals = (e: Endpoint) => {
  const delivered = e.delivered.reduce((a, b) => a + b, 0)
  const failed = e.failed.reduce((a, b) => a + b, 0)
  return { delivered, failed, rate: delivered + failed === 0 ? null : (delivered / (delivered + failed)) * 100 }
}

const statusLabel = (d: Delivery) => (d.status === 0 ? "Timed out" : String(d.status))
const latencyLabel = (ms: number) => (ms >= 10000 ? `${ms / 1000} s` : `${ms} ms`)

const Message = UiSchema.TaggedEnum({
  SelectedEndpoint: { id: Schema.String },
  SelectedDelivery: { id: Schema.String },
  SelectedTab: { value: Schema.String },
  Retried: { id: Schema.String },
  RetryDone: { id: Schema.String, ms: Schema.Number },
  Signed: { id: Schema.String, v1: Schema.String },
  OpenedAdd: {},
  ClosedAdd: {},
  TypedName: { value: Schema.String },
  TypedUrl: { value: Schema.String },
  SubmittedAdd: {}
})

/** The endpoint answers after a moment: a 200 in a time that depends on the delivery. */
const RetryDelivery = Command.make("WebhooksRetry", { args: { id: Schema.String } }, ({ id }) => {
  const ms = 110 + ([...id].reduce((a, c) => a + c.charCodeAt(0), 0) * 37) % 90
  return Effect.sleep(1100).pipe(Effect.as(Message.RetryDone({ id, ms })))
})

/** Signs `timestamp.payload` with the endpoint's secret: the `v1` of the signature header. */
const SignDelivery = Command.make(
  "WebhooksSign",
  { args: { id: Schema.String, secret: Schema.String, message: Schema.String } },
  ({ id, secret, message }) =>
    hmacSha256Hex(secret, message).pipe(
      Effect.match({ onSuccess: (v1) => Message.Signed({ id, v1 }), onFailure: () => Message.Signed({ id, v1: "" }) })
    )
)

/** The command that signs a delivery, or nothing when it is signed already or there is none. */
const signing = (endpoints: ReadonlyArray<Endpoint>, sigs: Readonly<Record<string, string>>, id: string) => {
  if (id === "" || sigs[id] !== undefined) return undefined
  for (const e of endpoints) {
    const d = e.deliveries.find((x) => x.id === id)
    if (d !== undefined) return SignDelivery.make({ id, secret: e.secret, message: `${stamp(d)}.${payloadText(e, d)}` })
  }
  return undefined
}

const URL_OK = /^https:\/\/[^\s/]+\.[^\s/]+/

export const Webhooks = Html.component({
  name: "WebhooksBlock",
  model: Schema.Struct({
    endpoints: Schema.Array(Endpoint),
    selected: Schema.String,
    delivery: Schema.String,
    tab: Schema.String,
    /** The `v1` signature of each delivery, once `crypto.subtle` has made it. */
    sigs: Schema.Record(Schema.String, Schema.String),
    adding: Schema.Boolean,
    addName: Schema.String,
    addUrl: Schema.String,
    addError: Schema.String,
    notice: Schema.String,
    nextId: Schema.Number
  }),
  message: Message
}).make({
  init: ($) =>
    $.set({
      endpoints: initialEndpoints,
      selected: "desk",
      delivery: "d2",
      tab: "payload",
      sigs: {},
      adding: false,
      addName: "",
      addUrl: "https://",
      addError: "",
      notice: "",
      nextId: 1
    }).run(signing(initialEndpoints, {}, "d2")!),
  update: {
    SelectedEndpoint: ($, { id }) => {
      const ep = $.model.endpoints.find((e) => e.id === id)
      if (ep === undefined) return $.model
      const delivery = ep.deliveries.find((d) => d.state === "failed")?.id ?? ep.deliveries[0]?.id ?? ""
      const next = $.evolve({ selected: id, delivery })
      const sign = signing($.model.endpoints, $.model.sigs, delivery)
      return sign === undefined ? next : next.run(sign)
    },
    SelectedDelivery: ($, { id }) => {
      const next = $.evolve({ delivery: id })
      const sign = signing($.model.endpoints, $.model.sigs, id)
      return sign === undefined ? next : next.run(sign)
    },
    SelectedTab: ($, { value }) => $.evolve({ tab: value }),
    Retried: ($, { id }) =>
      $.evolve({
        endpoints: $.model.endpoints.map((e) => ({
          ...e,
          deliveries: e.deliveries.map((d) => (d.id === id && d.state === "failed" ? { ...d, state: "retrying" as const } : d))
        })),
        delivery: id
      }).run(RetryDelivery.make({ id })),
    RetryDone: ($, { id, ms }) => {
      let said = ""
      const endpoints = $.model.endpoints.map((e) => {
        const d = e.deliveries.find((x) => x.id === id)
        if (d === undefined || d.state !== "retrying") return e
        said = `${d.event} delivered after a retry.`
        const hour = new Date(d.at).getUTCHours()
        const failed = e.failed.map((n, i) => (i === hour ? Math.max(0, n - 1) : n))
        const delivered = e.delivered.map((n, i) => (i === hour ? n + 1 : n))
        return {
          ...e,
          failed,
          delivered,
          deliveries: e.deliveries.map((x) =>
            x.id === id ? { ...x, status: 200, ms, attempt: x.attempt + 1, state: "ok" as const, retriedAt: RETRY_AT } : x
          )
        }
      })
      return $.evolve({ endpoints, notice: said })
    },
    Signed: ($, { id, v1 }) => $.evolve({ sigs: { ...$.model.sigs, [id]: v1 } }),
    OpenedAdd: ($) => $.evolve({ adding: true, addError: "" }),
    ClosedAdd: ($) => $.evolve({ adding: false, addName: "", addUrl: "https://", addError: "" }),
    TypedName: ($, { value }) => $.evolve({ addName: value, addError: "" }),
    TypedUrl: ($, { value }) => $.evolve({ addUrl: value, addError: "" }),
    SubmittedAdd: ($) => {
      const name = $.model.addName.trim()
      const url = $.model.addUrl.trim()
      if (name === "") return $.evolve({ addError: "Name the endpoint so you can find it in the list." })
      if (!URL_OK.test(url)) return $.evolve({ addError: "Use an https:// address, such as https://hooks.example.com/fernhill." })
      const id = `new-${$.model.nextId}`
      const endpoint: Endpoint = {
        id,
        name,
        url: url.replace(/^https:\/\//, ""),
        added: "11 November 2026",
        addedBy: "Priya Nair",
        secret: `whsec_test_${id.replace("-", "")}0c7a51e9d3f2b84`.slice(0, 27),
        apiVersion: "2026-09-01",
        delivered: none(24),
        failed: none(24),
        deliveries: []
      }
      return $.evolve({
        endpoints: [...$.model.endpoints, endpoint],
        selected: id,
        delivery: "",
        adding: false,
        addName: "",
        addUrl: "https://",
        addError: "",
        nextId: $.model.nextId + 1,
        notice: `${name} added. Fernhill signs every post with its secret.`
      })
    }
  },
  view: (h, model) => {
    const ep = model.endpoints.find((e) => e.id === model.selected) ?? model.endpoints[0]
    const failingCount = model.endpoints.filter((e) => failing(e) > 0).length
    const summary =
      `${model.endpoints.length} ${model.endpoints.length === 1 ? "endpoint" : "endpoints"}, ` +
      (failingCount === 0 ? "none with failed deliveries" : `${failingCount} with failed deliveries`)

    const label = "text-sm font-medium text-foreground"
    const addForm = h.form
      .attr("class", "flex items-start gap-4 border-t border-border px-5 py-5")
      .attr("aria-label", "Add an endpoint")
      .on("submit", () => Message.SubmittedAdd())
      .children(
        h.div.attr("class", "flex w-52 flex-col gap-2").children(
          h.label.attr("for", "webhooks-add-name").attr("class", label).children("Name"),
          Input(h, { className: "h-10 text-base" })
            .attr("id", "webhooks-add-name")
            .attr("placeholder", "Room display")
            .attr("autocomplete", "off")
            .attr("aria-invalid", model.addError === "" ? undefined : "true")
            .attr("aria-describedby", model.addError === "" ? undefined : "webhooks-add-error")
            .value(model.addName)
            .on("input", ({ value }: { readonly value: string }) => Message.TypedName({ value }))
            .onMount(FocusOnMount({}))
        ),
        h.div.attr("class", "flex min-w-0 flex-1 flex-col gap-2").children(
          h.label.attr("for", "webhooks-add-url").attr("class", label).children("Endpoint address"),
          Input(h, { className: "h-10 font-mono text-base" })
            .attr("id", "webhooks-add-url")
            .attr("inputmode", "url")
            .attr("autocomplete", "off")
            .attr("aria-invalid", model.addError === "" ? undefined : "true")
            .attr("aria-describedby", model.addError === "" ? undefined : "webhooks-add-error")
            .value(model.addUrl)
            .on("input", ({ value }: { readonly value: string }) => Message.TypedUrl({ value })),
          model.addError === ""
            ? ""
            : h.p.attr("id", "webhooks-add-error").attr("role", "alert").attr("class", cn("text-xs", toneText.danger)).children(model.addError)
        ),
        h.div.attr("class", "mt-[1.625rem] flex items-center gap-2").children(
          Button(h, { variant: "ghost", className: "h-10 px-4 font-semibold text-foreground" }).on("click", Message.ClosedAdd()).children("Cancel"),
          Button(h, { className: "h-10 px-5 font-semibold" }).attr("type", "submit").children("Add")
        )
      )

    const endpointRow = (e: Endpoint) => {
      const t = totals(e)
      const bad = failing(e)
      const on = e.id === ep?.id
      return h.li.key(e.id).children(
        h.button
          .attr("type", "button")
          .attr("aria-pressed", on ? "true" : "false")
          .attr(
            "class",
            cn(
              "flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-3.5 text-left transition-colors",
              "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on && "bg-muted/60"
            )
          )
          .on("click", Message.SelectedEndpoint({ id: e.id }))
          .children(
            h.span.attr("class", "flex min-w-0 flex-col gap-1").children(
              h.span.attr("class", "text-[0.9375rem] font-medium leading-5 text-foreground").children(e.name),
              h.span.attr("class", "truncate font-mono text-xs text-muted-foreground").children(e.url)
            ),
            h.span.attr("class", "flex shrink-0 flex-col items-end gap-1.5").children(
              t.rate === null
                ? h.span.attr("class", "text-[0.9375rem] text-muted-foreground").children("No posts yet")
                : RollingNumber(h, { key: `rate-${e.id}`, text: `${t.rate.toFixed(1)}%`, className: "text-[0.9375rem] text-foreground" }),
              t.rate === null
                ? StatusPill(h, { tone: "neutral" }).children("Waiting")
                : bad > 0
                ? StatusPill(h, { tone: "warning" }).children(Icon(h, TriangleAlertIcon, { size: 12 }), `${bad} failing`)
                : StatusPill(h, { tone: "success" }).children(Icon(h, CircleCheckIcon, { size: 12 }), "Healthy")
            )
          )
      )
    }

    const chart = (e: Endpoint) => {
      const t = totals(e)
      const peak = Math.max(1, ...e.delivered.map((n, i) => n + (e.failed[i] ?? 0)))
      return h.div.attr("class", "flex flex-col gap-3").children(
        h.div.attr("class", "flex items-center gap-4 text-xs text-muted-foreground").children(
          h.span.attr("class", "flex items-center gap-2").children(h.span.attr("class", "size-2 rounded-full bg-blue-400"), `${t.delivered} delivered`),
          h.span.attr("class", "flex items-center gap-2").children(h.span.attr("class", "size-2 rounded-full bg-[oklch(0.76_0.15_42)]"), `${t.failed} failed`)
        ),
        h.div
          .attr("role", "img")
          .attr("aria-label", `Posts per hour: ${t.delivered} delivered, ${t.failed} failed`)
          .attr("class", "flex h-[8.75rem] items-end gap-0.5 pt-3")
          .children(
            e.delivered.map((n, hour) => {
              const bad = e.failed[hour] ?? 0
              return h.div
                .key(`bar-${e.id}-${hour}`)
                .attr("title", `${String(hour).padStart(2, "0")}:00, ${n} delivered, ${bad} failed`)
                .attr("class", "relative flex h-full flex-1 flex-col justify-end")
                .children(
                  bad > 0 ? h.span.attr("class", "mx-auto mb-1 size-[0.3125rem] rounded-full bg-[oklch(0.76_0.15_42)]") : "",
                  bad > 0 ? h.span.attr("class", "w-full bg-[oklch(0.76_0.15_42)]").style({ height: `${(bad / peak) * 128}px`, minHeight: "0.25rem" }) : "",
                  h.span.attr("class", "w-full bg-blue-400").style({ height: `${(n / peak) * 128}px` })
                )
            })
          ),
        h.div.attr("class", "relative flex justify-between text-xs text-muted-foreground").attr("aria-hidden", "true").children(
          h.span.children("00:00"),
          h.span.children("12:00"),
          h.span.children("23:00")
        )
      )
    }

    const historyRow = (e: Endpoint, d: Delivery) => {
      const on = d.id === model.delivery
      const tone = d.state === "retrying" ? "warning" : d.state === "failed" ? "danger" : "success"
      return h.li.key(d.id).children(
        h.button
          .attr("type", "button")
          .attr("aria-pressed", on ? "true" : "false")
          .attr(
            "class",
            cn(
              "flex w-full cursor-pointer items-center gap-4 rounded-lg px-2 py-2 text-left transition-colors",
              "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on && "bg-muted/60"
            )
          )
          .on("click", Message.SelectedDelivery({ id: d.id }))
          .children(
            StatusPill(h, { tone, className: "h-[1.375rem] w-[4.75rem] justify-center" }).children(
              d.state === "retrying" ? "Retrying" : statusLabel(d)
            ),
            h.span.attr("class", "min-w-0 flex-1 truncate font-mono text-[0.8125rem] text-foreground").children(d.event),
            h.span.attr("class", "font-mono text-[0.8125rem] tabular-nums text-muted-foreground").children(formatClock(d.at)),
            h.span.attr("class", "w-14 text-right font-mono text-[0.8125rem] tabular-nums text-muted-foreground").children(latencyLabel(d.ms))
          )
      )
    }

    const detail = (e: Endpoint) => {
      const d = e.deliveries.find((x) => x.id === model.delivery) ?? e.deliveries[0]
      const v1 = d === undefined ? undefined : model.sigs[d.id]
      const signature = d === undefined ? "" : `t=${stamp(d)},v1=${v1 ?? ""}`
      const headers: ReadonlyArray<readonly [string, string]> =
        d === undefined
          ? []
          : [
            ["Content-Type", "application/json"],
            ["User-Agent", "Fernhill-Webhooks/2.4"],
            ["Fernhill-Event", d.event],
            ["Fernhill-Attempt", String(d.attempt)],
            ["Fernhill-Signature", v1 === undefined ? "signing" : v1 === "" ? signature : `t=${stamp(d)},v1=${v1.slice(0, 4)}${"•".repeat(8)}`]
          ]
      const copyText =
        d === undefined ? "" : model.tab === "headers" ? headers.map(([k, v]) => `${k}: ${k === "Fernhill-Signature" ? signature : v}`).join("\n") : payloadText(e, d)
      const retrying = d?.state === "retrying"
      const note =
        d === undefined
          ? ""
          : d.retriedAt === null
          ? `Attempt ${d.attempt} of ${d.attempt}, posted at ${formatClock(d.at)}`
          : `Attempt ${d.attempt} of ${d.attempt}, retried at ${formatClock(d.retriedAt)}`
      return Tabs(h, {
        key: "webhooks-tabs",
        value: model.tab,
        onValueChange: (value) => Message.SelectedTab({ value }),
        tabs: ["payload", "headers"],
        view: (t) =>
          t.root({ className: "min-w-0" }).children(
            h.div.attr("class", "flex items-center justify-between gap-3").children(
              t.list({ className: cn(underlineTabs.list, "w-auto") }).children(
                t.trigger("payload", { className: underlineTabs.trigger }).children("Payload"),
                t.trigger("headers", { className: underlineTabs.trigger }).children("Headers")
              ),
              h.div.attr("class", "flex items-center gap-2").children(
                d !== undefined && d.state !== "ok"
                  ? Button(h, { variant: "outline", disabled: retrying, className: "h-10 gap-2 px-4 font-semibold text-foreground" })
                    .attr("aria-label", retrying ? `Retrying ${d.event}` : `Retry ${d.event} from ${formatClock(d.at)}`)
                    .on("click", Message.Retried({ id: d.id }))
                    .children(
                      retrying ? Icon(h, LoaderCircle, { size: 14, className: "animate-spin" }) : Icon(h, RotateCwIcon, { size: 14 }),
                      retrying ? "Retrying" : "Retry"
                    )
                  : "",
                d === undefined ? "" : CopyButton(h, { key: "webhooks-copy-body", value: copyText, label: model.tab === "headers" ? "Copy headers" : "Copy payload" })
              )
            ),
            h.p.attr("class", "mb-2 mt-3 text-xs text-muted-foreground").children(note),
            d === undefined
              ? h.div.attr("class", "flex h-60 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground").children("Posts to this endpoint show up here.")
              : [
                t.content("payload", { className: "mt-0" })?.key("panel-payload").children(
                  h.pre
                    .attr("tabindex", "0")
                    .attr("aria-label", "Payload")
                    .attr("class", "h-60 overflow-auto rounded-xl border border-border bg-background p-4 font-mono text-xs leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
                    .children(payloadText(e, d))
                ),
                t.content("headers", { className: "mt-0" })?.key("panel-headers").children(
                  h.dl
                    .attr("tabindex", "0")
                    .attr("aria-label", "Headers")
                    .attr("class", "h-60 overflow-auto rounded-xl border border-border bg-background p-4 font-mono text-xs leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
                    .children(
                      headers.map(([k, v]) =>
                        h.div.key(k).attr("class", "grid grid-cols-[10.5rem_1fr] gap-3 py-1").children(
                          h.dt.attr("class", "text-foreground").children(k),
                          h.dd.attr("class", "break-all text-foreground").children(v)
                        )
                      )
                    )
                )
              ]
          )
      })
    }

    return Card(h, { className: "w-full overflow-hidden rounded-2xl" }).attr("aria-label", "Webhooks").children(
      h.div.attr("class", "flex items-start justify-between gap-6 px-5 pb-5 pt-5").children(
        h.div.attr("class", "min-w-0").children(
          h.h2.attr("class", "text-base font-semibold text-foreground").children("Webhooks"),
          h.p.attr("class", "mt-1 max-w-[35rem] text-sm text-muted-foreground").children(
            "Fernhill signs every post with the endpoint secret. A failed post is retried 3 times over the next hour, or you can retry it now."
          ),
          h.p.attr("class", "mt-3 text-xs text-muted-foreground").attr("aria-live", "polite").children(summary)
        ),
        Button(h, { variant: "outline", className: "h-10 gap-2 px-4 font-semibold text-foreground", disabled: model.adding })
          .on("click", Message.OpenedAdd())
          .children(Icon(h, Plus, { size: 14 }), "Add endpoint")
      ),
      model.adding ? addForm : "",
      h.ul.attr("aria-label", "Endpoints").attr("class", "border-t border-border px-4 py-2").children(model.endpoints.map(endpointRow)),
      ep === undefined
        ? ""
        : h.section.attr("aria-label", `${ep.name} deliveries`).attr("class", "flex flex-col gap-5 border-t border-border px-5 py-5").children(
          h.div.attr("class", "flex flex-col gap-2").children(
            h.h3.attr("class", "text-[0.9375rem] font-medium text-foreground").children(ep.name),
            h.p.attr("class", "flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground").children(
              h.span.children(`Added by ${ep.addedBy} on ${ep.added}`),
              h.span.attr("class", "flex items-center gap-1").children(
                "Secret",
                h.span.attr("class", "ml-1 font-mono text-[0.8125rem] font-medium text-foreground").children(`${ep.secret.slice(0, 11)}••••${ep.secret.slice(-4)}`),
                CopyButton(h, { key: `webhooks-copy-secret-${ep.id}`, value: ep.secret, label: "Copy signing secret", className: "size-6 w-6 h-6" })
              ),
              h.span.children(`API version ${ep.apiVersion}`)
            )
          ),
          chart(ep),
          h.div.attr("class", "grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-8").children(
            h.div.attr("class", "flex min-w-0 flex-col gap-3").children(
              h.h3.attr("class", "text-[0.9375rem] font-medium text-foreground").children("Delivery history"),
              ep.deliveries.length === 0
                ? h.p.attr("class", "rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground").children("Nothing has been posted to this endpoint yet.")
                : h.ul.attr("aria-label", "Delivery history").attr("class", "-mx-2 flex flex-col gap-0.5").children(ep.deliveries.map((d) => historyRow(ep, d)))
            ),
            detail(ep)
          )
        ),
      h.p.attr("role", "status").attr("class", "sr-only").children(model.notice)
    )
  }
})
