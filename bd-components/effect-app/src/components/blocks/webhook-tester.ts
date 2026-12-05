// Webhook tester: edit a test payload, send it to an endpoint, read the answer.
// Sending signs the exact text in the editor with a real HMAC-SHA-256 from
// `crypto.subtle` (`t=<unix>,v1=<hex>` over `<unix>.<body>`), then a simulated
// endpoint recomputes the same signature to say whether it verifies. The
// payload editor checks the JSON as you type; invalid JSON shows the parser's
// own message and disables Send. Ctrl or Cmd with Enter sends from anywhere
// in the block.
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlKeyboard } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Select } from "@/components/ui/select"
import { Tabs } from "@/components/ui/tabs"
import { Eye, EyeOff, Icon, LoaderCircle } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheckIcon, TriangleAlertIcon } from "./_account"
import {
  CircleXIcon,
  CopyButton,
  PenLineIcon,
  RotateCwIcon,
  SAMPLE_NOW,
  SendIcon,
  StatusPill,
  byteLength,
  formatClock,
  hmacSha256Hex,
  toneText,
  underlineTabs
} from "./_devtools"

// ----- Samples ---------------------------------------------------------------------------

/** The sample signing secret. The block masks all but its last four characters. */
const SECRET = "whsec_test_a81c5e07d2b43f9a" // Sample value for the demo, not a real secret. gitleaks:allow
const MASKED = "whsec_test_••••••••••••3f9a"
const DEFAULT_ENDPOINT = "https://desk.harbour-clinic.example/hooks/fernhill-bookings"
const HOST = "desk.harbour-clinic.example"

const EVENTS = [
  { value: "booking.created", label: "booking.created" },
  { value: "booking.cancelled", label: "booking.cancelled" },
  { value: "patient.updated", label: "patient.updated" },
  { value: "visit.checked_in", label: "visit.checked_in" }
] as const

const templates: Record<string, string> = {
  "booking.created": `{
  "id": "evt_test_7Hq2mKd91",
  "type": "booking.created",
  "created": 1793111528,
  "livemode": false,
  "data": {
    "booking_id": "bk_test_9032",
    "clinic": "Harbour Street",
    "practitioner": "Dr Lena Moss",
    "starts_at": "2026-11-02T09:30:00Z",
    "status": "confirmed"
  }
}`,
  "booking.cancelled": `{
  "id": "evt_test_2Nf8aPw04",
  "type": "booking.cancelled",
  "created": 1793111611,
  "livemode": false,
  "data": {
    "booking_id": "bk_test_9032",
    "clinic": "Harbour Street",
    "reason": "rescheduled",
    "status": "cancelled"
  }
}`,
  "patient.updated": `{
  "id": "evt_test_5Tc1vBx37",
  "type": "patient.updated",
  "created": 1793111702,
  "livemode": false,
  "data": {
    "patient_id": "pt_test_4417",
    "changed": ["phone", "preferred_name"]
  }
}`,
  "visit.checked_in": `{
  "id": "evt_test_9Kd6yQr58",
  "type": "visit.checked_in",
  "created": 1793111790,
  "livemode": false,
  "data": {
    "visit_id": "vs_test_1208",
    "clinic": "Harbour Street",
    "checked_in_at": "2026-11-02T09:24:41Z"
  }
}`
}

const Delivery = Schema.Struct({
  id: Schema.String,
  status: Schema.Number,
  event: Schema.String,
  at: Schema.Number,
  ms: Schema.Number,
  retrying: Schema.Boolean
})
type Delivery = typeof Delivery.Type

const at = (h: number, m: number, s: number): number => Date.UTC(2026, 10, 11, h, m, s)

const initialDeliveries: ReadonlyArray<Delivery> = [
  { id: "d1", status: 200, event: "booking.created", at: at(14, 32, 9), ms: 184, retrying: false },
  { id: "d2", status: 500, event: "patient.updated", at: at(14, 11, 42), ms: 412, retrying: false },
  { id: "d3", status: 200, event: "visit.checked_in", at: at(13, 57, 19), ms: 96, retrying: false }
]

const Answer = Schema.Struct({
  status: Schema.Number,
  statusText: Schema.String,
  ms: Schema.Number,
  verified: Schema.Boolean,
  body: Schema.String,
  headers: Schema.Array(Schema.Struct({ k: Schema.String, v: Schema.String })),
  request: Schema.String,
  signature: Schema.String
})
type Answer = typeof Answer.Type

// ----- Pure helpers ----------------------------------------------------------------------

type Checked = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: string }

export const checkJson = (text: string): Checked => {
  if (text.trim() === "") return { ok: false, error: "Add a JSON payload to send." }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (cause) {
    const raw = cause instanceof Error ? cause.message : "Not valid JSON."
    return { ok: false, error: raw.replace(/^JSON\.parse: /, "").replace(/\s+in JSON at position/, " at position") }
  }
}

const endpointOk = (url: string): boolean => /^https?:\/\/[^\s/]+\.[^\s/]+/.test(url.trim())

const pathOf = (url: string): string => {
  try {
    const u = new URL(url)
    return u.pathname + u.search
  } catch {
    return "/"
  }
}

const hostOf = (url: string): string => {
  try {
    return new URL(url).host
  } catch {
    return HOST
  }
}

/** Seconds since the epoch of the nth send, on the block's fixed clock. */
const stampOf = (sends: number): number => Math.floor(SAMPLE_NOW / 1000) + 37 * (sends + 1)

const STATUS_TEXT: Record<number, string> = { 200: "OK", 400: "Bad Request", 422: "Unprocessable Content", 500: "Internal Server Error" }

/** What the simulated endpoint answers for this request. */
const decide = (url: string, parsed: unknown, verified: boolean): { readonly status: number; readonly body: unknown } => {
  if (!verified) return { status: 400, body: { error: "signature_mismatch" } }
  if (pathOf(url).includes("/fail")) return { status: 500, body: { error: "internal_error" } }
  const type = typeof parsed === "object" && parsed !== null ? (parsed as { type?: unknown }).type : undefined
  if (typeof type !== "string") return { status: 400, body: { error: "missing_type" } }
  if (!EVENTS.some((e) => e.value === type)) return { status: 422, body: { error: "unknown_event", type } }
  const id = (parsed as { id?: unknown }).id
  return { status: 200, body: { received: true, verified: true, id: typeof id === "string" ? id : null } }
}

// ----- State ----------------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  TypedEndpoint: { value: Schema.String },
  PickedEvent: { value: Schema.String },
  TypedPayload: { value: Schema.String },
  Formatted: {},
  ToggledSecret: {},
  SendPressed: {},
  Signed: { run: Schema.Number, signature: Schema.String },
  Answered: { run: Schema.Number, answer: Answer },
  PickedTab: { value: Schema.String },
  Retried: { id: Schema.String },
  RetryDone: { id: Schema.String }
})

const Sign = Command.make("WebhookTesterSign", { args: { run: Schema.Number, stamp: Schema.Number, body: Schema.String } }, ({ run, stamp, body }) =>
  hmacSha256Hex(SECRET, `${stamp}.${body}`).pipe(
    Effect.match({
      onSuccess: (hex) => Message.Signed({ run, signature: `t=${stamp},v1=${hex}` }),
      onFailure: () => Message.Signed({ run, signature: "" })
    })
  )
)

/**
 * Sends the signed body to the simulated endpoint: it waits as a network
 * call would, recomputes the HMAC itself, and answers.
 */
const Transmit = Command.make(
  "WebhookTesterTransmit",
  { args: { run: Schema.Number, url: Schema.String, body: Schema.String, signature: Schema.String } },
  ({ run, url, body, signature }) =>
    Effect.gen(function*() {
      yield* Effect.sleep(420)
      const stamp = /t=(\d+)/.exec(signature)?.[1] ?? ""
      const expected = yield* hmacSha256Hex(SECRET, `${stamp}.${body}`)
      const verified = signature.endsWith(`v1=${expected}`)
      const parsed = checkJson(body)
      const decision = decide(url, parsed.ok ? parsed.value : undefined, verified)
      const responseBody = JSON.stringify(decision.body, null, 2)
      const bytes = byteLength(body)
      const ms = 82 + (bytes % 137)
      const headerLines: ReadonlyArray<readonly [string, string]> = [
        ["Host", hostOf(url)],
        ["Content-Type", "application/json"],
        ["User-Agent", "Fernhill-Webhooks/1.0"],
        ["Fernhill-Signature", signature],
        ["Content-Length", String(bytes)]
      ]
      const answer: Answer = {
        status: decision.status,
        statusText: STATUS_TEXT[decision.status] ?? "",
        ms,
        verified,
        body: responseBody,
        headers: [
          { k: "Content-Type", v: "application/json" },
          { k: "Content-Length", v: String(byteLength(responseBody)) },
          { k: "X-Request-Id", v: `req_${expected.slice(0, 12)}` },
          { k: "Cache-Control", v: "no-store" }
        ],
        request: `POST ${pathOf(url)} HTTP/1.1\n${headerLines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${body}`,
        signature
      }
      return Message.Answered({ run, answer })
    }).pipe(Effect.catch(() => Effect.succeed(Message.Signed({ run, signature: "" }))))
)

const Retry = Command.make("WebhookTesterRetry", { args: { id: Schema.String } }, ({ id }) =>
  Effect.sleep(750).pipe(Effect.as(Message.RetryDone({ id })))
)

const Phase = Schema.Literals(["idle", "signing", "sending", "done"])

const failedCount = (ds: ReadonlyArray<Delivery>): number => ds.filter((d) => d.status >= 300).length

export const WebhookTester = Html.component({
  name: "WebhookTesterBlock",
  model: Schema.Struct({
    endpoint: Schema.String,
    event: Schema.String,
    text: Schema.String,
    secretShown: Schema.Boolean,
    phase: Phase,
    run: Schema.Number,
    sends: Schema.Number,
    signature: Schema.String,
    answer: Schema.NullOr(Answer),
    tab: Schema.String,
    deliveries: Schema.Array(Delivery),
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    endpoint: DEFAULT_ENDPOINT,
    event: "booking.created",
    text: templates["booking.created"]!,
    secretShown: false,
    phase: "idle" as const,
    run: 0,
    sends: 0,
    signature: "",
    answer: null,
    tab: "body",
    deliveries: initialDeliveries,
    notice: ""
  }),
  update: {
    TypedEndpoint: ($, { value }) => $.evolve({ endpoint: value }),
    PickedEvent: ($, { value }) => $.evolve({ event: value, text: templates[value] ?? $.model.text }),
    TypedPayload: ($, { value }) => $.evolve({ text: value }),
    Formatted: ($) => {
      const c = checkJson($.model.text)
      return c.ok ? $.evolve({ text: JSON.stringify(c.value, null, 2) }) : $.model
    },
    ToggledSecret: ($) => $.evolve({ secretShown: !$.model.secretShown }),
    SendPressed: ($) => {
      const busy = $.model.phase === "signing" || $.model.phase === "sending"
      if (busy || !checkJson($.model.text).ok || !endpointOk($.model.endpoint)) return $.model
      const run = $.model.run + 1
      return $.evolve({ phase: "signing" as const, run, signature: "", notice: "Signing the payload." }).run(
        Sign.make({ run, stamp: stampOf($.model.sends), body: $.model.text })
      )
    },
    Signed: ($, { run, signature }) => {
      if (run !== $.model.run || $.model.phase !== "signing") return $.model
      if (signature === "") return $.evolve({ phase: "idle" as const, notice: "Signing failed in this browser." })
      return $.evolve({ phase: "sending" as const, signature, notice: "Signed. Sending to the endpoint." }).run(
        Transmit.make({ run, url: $.model.endpoint, body: $.model.text, signature })
      )
    },
    Answered: ($, { run, answer }) => {
      if (run !== $.model.run || $.model.phase !== "sending") return $.model
      const sends = $.model.sends + 1
      const delivery: Delivery = {
        id: `d${run + 3}`,
        status: answer.status,
        event: (() => {
          const c = checkJson($.model.text)
          const type = c.ok && typeof c.value === "object" && c.value !== null ? (c.value as { type?: unknown }).type : undefined
          return typeof type === "string" ? type : $.model.event
        })(),
        at: SAMPLE_NOW + 37_000 * sends,
        ms: answer.ms,
        retrying: false
      }
      return $.evolve({
        phase: "done" as const,
        sends,
        answer,
        tab: "body",
        deliveries: [delivery, ...$.model.deliveries].slice(0, 5),
        notice: `The endpoint answered ${answer.status} ${answer.statusText} in ${answer.ms} ms. The signature ${answer.verified ? "verified" : "did not verify"}.`
      })
    },
    PickedTab: ($, { value }) => $.evolve({ tab: value }),
    Retried: ($, { id }) => {
      const d = $.model.deliveries.find((x) => x.id === id)
      if (d === undefined || d.status < 300 || d.retrying) return $.model
      return $.evolve({
        deliveries: $.model.deliveries.map((x) => (x.id === id ? { ...x, retrying: true } : x)),
        notice: `Retrying ${d.event}.`
      }).run(Retry.make({ id }))
    },
    RetryDone: ($, { id }) => {
      const sends = $.model.sends + 1
      const d = $.model.deliveries.find((x) => x.id === id)
      if (d === undefined) return $.model
      return $.evolve({
        sends,
        deliveries: $.model.deliveries.map((x) =>
          x.id === id ? { ...x, status: 200, ms: 120, at: SAMPLE_NOW + 37_000 * sends, retrying: false } : x
        ),
        notice: `${d.event} was delivered on the retry.`
      })
    }
  },
  view: (h, model) => {
    const checked = checkJson(model.text)
    const endpointValid = endpointOk(model.endpoint)
    const busy = model.phase === "signing" || model.phase === "sending"
    const canSend = checked.ok && endpointValid && !busy
    const lines = model.text.split("\n")
    const widest = lines.reduce((m, l) => Math.max(m, l.length), 0)
    const failed = failedCount(model.deliveries)

    const stepper = (() => {
      const done1 = model.phase !== "idle" && model.phase !== "signing" ? true : model.phase === "idle" && model.answer !== null
      const done2 = model.phase === "done" || (model.phase === "idle" && model.answer !== null)
      const done3 = model.phase === "done" || (model.phase === "idle" && model.answer !== null)
      const active = model.phase === "signing" ? 0 : model.phase === "sending" ? 1 : -1
      const steps = [
        { label: "Signed", sub: "HMAC SHA-256", icon: PenLineIcon, done: done1 || model.phase === "sending" },
        { label: "Sent", sub: "POST", icon: SendIcon, done: done2 },
        {
          label: "Response",
          sub: model.phase === "sending" ? "Waiting" : done3 && model.answer !== null ? `${model.answer.status}, ${model.answer.ms} ms` : "Not sent",
          icon: CircleCheckIcon,
          done: done3
        }
      ] as const
      return h.ol.attr("aria-label", "Progress of the test").attr("class", "-mt-2 flex shrink-0 items-start").children(
        steps.map((step, i) => {
          const isActive = active === i
          const lineDone = i < steps.length - 1 && steps[i + 1]!.done
          return h.li
            .key(step.label)
            .attr("class", cn("flex flex-col", i < 2 ? "w-[9.5rem]" : "w-[5rem]"))
            .attr("aria-current", isActive ? "step" : undefined)
            .children(
              h.div.attr("class", "flex items-center").children(
                h.span
                  .attr(
                    "class",
                    cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border bg-background transition-colors",
                      step.done ? "border-green-400/60 text-green-400" : isActive ? "border-primary text-primary" : "border-border text-muted-foreground"
                    )
                  )
                  .attr("aria-hidden", "true")
                  .children(isActive ? Icon(h, LoaderCircle, { size: 12, className: "motion-safe:animate-spin" }) : Icon(h, step.icon, { size: 12 })),
                i < steps.length - 1
                  ? h.span.attr("aria-hidden", "true").attr("class", cn("ml-14 mr-2.5 h-px flex-1 transition-colors", lineDone ? "bg-green-400/60" : "bg-border"))
                  : ""
              ),
              h.span.attr("class", "mt-2 text-xs font-medium text-foreground").children(step.label),
              h.span.attr("class", "mt-1 max-w-[4.75rem] text-xs text-muted-foreground").children(step.sub)
            )
        })
      )
    })()

    const header = h.div.attr("class", "flex items-start justify-between gap-6 border-b border-border px-5 pb-4 pt-6").children(
      h.div.attr("class", "max-w-[24rem]").children(
        h.h2.attr("class", "text-base font-semibold text-foreground").children("Test a webhook"),
        h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children("Send a signed sample event to your endpoint and check that it answers 2xx.")
      ),
      stepper
    )

    const fieldLabel = "text-xs text-muted-foreground"

    const controls = h.div.attr("class", "grid grid-cols-[1fr_10.25rem_16rem] items-end gap-x-4 px-5 pt-5").children(
      h.div.attr("class", "flex min-w-0 flex-col gap-2").children(
        h.label.attr("for", "webhook-tester-endpoint").attr("class", fieldLabel).children("Endpoint"),
        h.div.attr("class", "flex items-center gap-2").children(
          StatusPill(h, { tone: "info", className: "rounded-md px-2 py-1 font-mono text-[11px] font-semibold" }).children("POST"),
          Input(h, { className: "h-9 min-w-0 flex-1 font-mono text-base" })
            .attr("id", "webhook-tester-endpoint")
            .attr("autocomplete", "off")
            .attr("spellcheck", "false")
            .attr("aria-invalid", endpointValid ? undefined : "true")
            .attr("aria-describedby", "webhook-tester-status")
            .value(model.endpoint)
            .on("input", ({ value }: { readonly value: string }) => Message.TypedEndpoint({ value }))
        )
      ),
      h.div.attr("class", "flex min-w-0 flex-col gap-2").children(
        h.label.attr("for", "webhook-tester-event").attr("class", fieldLabel).children("Event"),
        Select(h, {
          key: "webhook-tester-event",
          id: "webhook-tester-event",
          value: model.event,
          onValueChange: (value) => Message.PickedEvent({ value }),
          items: EVENTS,
          view: (s) => [
            s.trigger({ className: "h-9 w-full font-mono text-xs font-medium", attrs: { id: "webhook-tester-event" } }, s.value()),
            s.content({}, ...EVENTS.map((e) => s.item({ value: e.value })))
          ]
        })
      ),
      h.div.attr("class", "flex min-w-0 flex-col gap-2").children(
        h.span.attr("class", fieldLabel).attr("id", "webhook-tester-secret-label").children("Signing secret"),
        h.div.attr("class", "flex h-9 items-center gap-0.5 rounded-lg border border-border bg-background pl-3 pr-1").children(
          h.span
            .attr("class", "min-w-0 flex-1 truncate font-mono text-xs text-foreground")
            .attr("aria-labelledby", "webhook-tester-secret-label")
            .children(model.secretShown ? SECRET : MASKED),
          Button(h, { variant: "ghost", size: "icon-sm", className: "size-7 text-foreground" })
            .attr("aria-label", model.secretShown ? "Hide signing secret" : "Show signing secret")
            .attr("aria-pressed", model.secretShown ? "true" : "false")
            .on("click", Message.ToggledSecret())
            .children(Icon(h, model.secretShown ? EyeOff : Eye, { size: 14 })),
          CopyButton(h, { key: "webhook-tester-copy-secret", value: SECRET, label: "Copy signing secret", className: "size-7 text-foreground" })
        )
      )
    )

    const editor = h.div.attr("class", "px-5 pt-4").children(
      h.div
        .attr(
          "class",
          cn(
            "flex h-[15.9rem] overflow-auto rounded-lg border bg-background has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
            checked.ok ? "border-border" : "border-destructive/70"
          )
        )
        .children(
          h.div.attr("class", "flex min-w-full w-max").style({ minHeight: "100%" }).children(
            h.div
              .attr("aria-hidden", "true")
              .attr("class", "sticky left-0 z-10 w-10 shrink-0 select-none bg-background py-2 pr-3 text-right font-mono text-sm leading-[23px] text-muted-foreground")
              .children(lines.map((_, i) => h.div.key(String(i)).children(String(i + 1)))),
            h.textarea
              .attr("aria-label", "Test payload, JSON")
              .attr("aria-invalid", checked.ok ? undefined : "true")
              .attr("aria-describedby", "webhook-tester-status")
              .attr("spellcheck", "false")
              .attr("autocomplete", "off")
              .attr("autocapitalize", "off")
              .attr("wrap", "off")
              .attr("class", "block flex-1 resize-none overflow-hidden border-0 bg-transparent py-2 pl-1 pr-4 font-mono text-base leading-[23px] text-foreground outline-none")
              .style({ height: `${lines.length * 23 + 16}px`, minWidth: `${widest + 4}ch` })
              .value(model.text)
              .on("input", ({ value }: { readonly value: string }) => Message.TypedPayload({ value }))
          )
        ),
      h.div.attr("class", "mt-2 flex items-center justify-between gap-3 px-2").children(
        h.p
          .attr("id", "webhook-tester-status")
          .attr("role", "status")
          .attr("class", cn("flex min-w-0 items-center gap-2 text-xs", checked.ok && endpointValid ? "text-green-400" : toneText.danger))
          .children(
            Icon(h, checked.ok && endpointValid ? CircleCheckIcon : TriangleAlertIcon, { size: 14, className: "shrink-0" }),
            h.span
              .attr("class", "min-w-0 truncate")
              .children(
                !checked.ok
                  ? `Invalid JSON: ${checked.error}`
                  : !endpointValid
                  ? "The endpoint must be a full URL, such as https://example.com/hooks."
                  : `Valid JSON, ${byteLength(model.text)} bytes`
              )
          ),
        Button(h, { variant: "ghost", className: "h-8 px-3 font-semibold text-foreground", disabled: !checked.ok })
          .on("click", Message.Formatted())
          .children("Format")
      )
    )

    const sendRow = h.div.attr("class", "flex items-center justify-between gap-3 px-5 pb-5 pt-5").children(
      h.p.attr("class", "flex items-center gap-2 text-xs text-muted-foreground").children(
        Kbd(h).children("Ctrl"),
        Kbd(h).children("Enter"),
        "to send, or Cmd on a Mac"
      ),
      Button(h, { className: "h-10 gap-2 px-4 font-semibold", disabled: !canSend })
        .attr("aria-keyshortcuts", "Control+Enter Meta+Enter")
        .on("click", Message.SendPressed())
        .children(
          busy ? Icon(h, LoaderCircle, { size: 14, className: "motion-safe:animate-spin" }) : Icon(h, SendIcon, { size: 14 }),
          busy ? (model.phase === "signing" ? "Signing" : "Sending") : "Send test event"
        )
    )

    const answer = model.answer
    const panelClass =
      "max-h-56 min-h-28 overflow-auto rounded-xl border border-border bg-background p-4 font-mono text-xs leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    const copyText = answer === null ? "" : model.tab === "headers" ? answer.headers.map((x) => `${x.k}: ${x.v}`).join("\n") : model.tab === "request" ? answer.request : answer.body
    const result = Tabs(h, {
      key: "webhook-tester-tabs",
      value: model.tab,
      onValueChange: (value) => Message.PickedTab({ value }),
      tabs: ["body", "headers", "request"],
      view: (t) =>
        t.root({ className: "min-w-0 px-5 pb-5 pt-4" }).children(
          h.div.attr("class", "flex items-center justify-between gap-3").children(
            t.list({ className: cn(underlineTabs.list, "w-auto") }).children(
              t.trigger("body", { className: underlineTabs.trigger }).children("Body"),
              t.trigger("headers", { className: underlineTabs.trigger }).children("Headers"),
              t.trigger("request", { className: underlineTabs.trigger }).children("Request")
            ),
            answer === null
              ? ""
              : h.div.attr("class", "flex items-center gap-2").children(
                StatusPill(h, { tone: answer.status < 300 ? "success" : "danger" }).children(`${answer.status} ${answer.statusText}`),
                h.span.attr("class", cn("text-xs", answer.verified ? toneText.success : toneText.danger)).children(answer.verified ? "Signature verified" : "Signature mismatch"),
                CopyButton(h, { key: "webhook-tester-copy-result", value: copyText, label: model.tab === "headers" ? "Copy headers" : model.tab === "request" ? "Copy request" : "Copy body" })
              )
          ),
          answer === null
            ? h.div
              .attr("class", "mt-4 flex h-28 items-center justify-center rounded-xl border border-dashed border-border px-4 text-center text-sm text-muted-foreground")
              .children(busy ? "Waiting for the endpoint to answer." : "Send a test event to see what the endpoint answers.")
            : h.div.attr("class", "mt-3").children(
              t.content("body", { className: "mt-0" })?.key("panel-body").children(
                h.pre.attr("tabindex", "0").attr("aria-label", "Response body").attr("class", panelClass).children(answer.body)
              ),
              t.content("headers", { className: "mt-0" })?.key("panel-headers").children(
                h.dl.attr("tabindex", "0").attr("aria-label", "Response headers").attr("class", panelClass).children(
                  answer.headers.map((x) =>
                    h.div.key(x.k).attr("class", "grid grid-cols-[10rem_1fr] gap-3 py-0.5").children(
                      h.dt.attr("class", "text-muted-foreground").children(x.k),
                      h.dd.attr("class", "break-all").children(x.v)
                    )
                  )
                )
              ),
              t.content("request", { className: "mt-0" })?.key("panel-request").children(
                h.pre.attr("tabindex", "0").attr("aria-label", "Request as sent").attr("class", cn(panelClass, "whitespace-pre")).children(answer.request)
              )
            )
        )
    })

    const deliveries = h.section.attr("aria-label", "Recent deliveries").attr("class", "px-5 pb-4 pt-3").children(
      h.div.attr("class", "flex items-center justify-between").children(
        h.h3.attr("class", "text-sm font-medium text-foreground").children("Recent deliveries"),
        h.span.attr("class", "text-xs text-muted-foreground").children(failed === 0 ? "All delivered" : `${failed} failed`)
      ),
      h.ul.attr("class", "mt-2 flex flex-col").children(
        model.deliveries.map((d) => {
          const ok = d.status < 300
          return h.li
            .key(d.id)
            .attr("class", "grid h-11 grid-cols-[4.5rem_1fr_6rem_4.5rem_6.5rem] items-center gap-x-3 px-2")
            .children(
              StatusPill(h, { tone: ok ? "success" : "danger", className: "w-fit gap-1.5 px-2.5 py-1" }).children(
                Icon(h, ok ? CircleCheckIcon : CircleXIcon, { size: 12 }),
                String(d.status)
              ),
              h.span.attr("class", "truncate font-mono text-xs text-foreground").children(d.event),
              h.span.attr("class", "text-right text-xs tabular-nums text-muted-foreground").children(formatClock(d.at, true)),
              h.span.attr("class", "text-right text-xs tabular-nums text-muted-foreground").children(`${d.ms} ms`),
              ok
                ? h.span.children("")
                : Button(h, { variant: "ghost", disabled: d.retrying, className: "h-8 justify-self-end gap-2 px-2 font-semibold text-foreground" })
                  .attr("aria-label", d.retrying ? `Retrying ${d.event}` : `Retry ${d.event} from ${formatClock(d.at, true)}`)
                  .on("click", Message.Retried({ id: d.id }))
                  .children(
                    d.retrying ? Icon(h, LoaderCircle, { size: 14, className: "motion-safe:animate-spin" }) : Icon(h, RotateCwIcon, { size: 14 }),
                    d.retrying ? "Retrying" : "Retry"
                  )
            )
        })
      )
    )

    return Card(h, { className: "w-full overflow-hidden rounded-2xl" })
      .attr("aria-label", "Webhook tester")
      .on(
        "keydown",
        HtmlKeyboard.shortcuts([{ key: "Enter", mod: true, whileTyping: true, message: Message.SendPressed() }])
      )
      .children(
        header,
        controls,
        editor,
        sendRow,
        h.div.attr("class", "border-t border-border").children(result),
        deliveries,
        h.p.attr("role", "status").attr("class", "sr-only").children(model.notice)
      )
  }
})
