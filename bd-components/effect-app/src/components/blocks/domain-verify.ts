// Custom domain: add a booking domain, copy its DNS records, and check them
// until it goes live. A check is a short run of probes: a clock the block's
// state switches on while it is checking ticks the resolver count up, and a
// script of three passes decides what each check finds, the way a real DNS
// change spreads. The TXT value for a new domain is a real SHA-256 of its name.
import { Effect, Queue, Schema, Stream } from "effect"
import { Command, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheckIcon, GlobeIcon, Trash2Icon, TriangleAlertIcon } from "./_account"
import { CircleXIcon, CodeRow, FocusOnMount, RotateCwIcon, StatusPill, sha256Hex, toneText } from "./_devtools"
import { RollingNumber } from "./_roll"

// ----- The three-pass script ---------------------------------------------------------

const RESOLVERS = 12
const PROBES = 4
const PROBE_MS = 450

const A_VALUE = "198.51.100.24"
const CNAME_VALUE = "edge.fernhill-sites.example"
const DEMO_DOMAIN = "book.harbourclinic.example"
const DEMO_TOKEN = "demo1ac0ffee41"

type Status = "valid" | "misconfigured" | "missing"
interface Finding {
  readonly status: Status
  readonly note: string
}
interface Pass {
  readonly resolvers: number
  readonly findings: readonly [Finding, Finding, Finding]
}

const MATCH_ALL: Finding = { status: "valid", note: "Matches in all regions." }

/** What each successive check finds. The last pass repeats for every check after it. */
const PASSES: ReadonlyArray<Pass> = [
  {
    resolvers: 4,
    findings: [
      { status: "misconfigured", note: `Found 203.0.113.9. Change the A record to ${A_VALUE}.` },
      { status: "missing", note: "No CNAME record for www yet. Add it at your DNS host." },
      MATCH_ALL
    ]
  },
  {
    resolvers: 8,
    findings: [
      { status: "valid", note: "Matches in 8 of 12 regions." },
      { status: "misconfigured", note: `Found cname.old-host.example. Point the CNAME at ${CNAME_VALUE}.` },
      MATCH_ALL
    ]
  },
  { resolvers: RESOLVERS, findings: [MATCH_ALL, MATCH_ALL, MATCH_ALL] }
]

const passAt = (n: number): Pass => PASSES[Math.min(n, PASSES.length - 1)]!

const needFix = (pass: Pass): number => pass.findings.filter((f) => f.status !== "valid").length

const recordsFor = (token: string) =>
  [
    { type: "A", name: "@", value: A_VALUE },
    { type: "CNAME", name: "www", value: CNAME_VALUE },
    { type: "TXT", name: "_fernhill", value: `fernhill-verify=${token}` }
  ] as const

/** Strips a pasted scheme, path and spaces; returns the lower-cased host. */
export const normaliseDomain = (text: string): string =>
  text.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#].*$/, "")

const HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/

// ----- State -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  CheckStarted: {},
  Probed: {},
  Removed: {},
  TypedDraft: { value: Schema.String },
  SubmittedDraft: {},
  TokenReady: { domain: Schema.String, token: Schema.String }
})

/** Ticks `Probed` while a check is running; stops when it is not. */
const ProbeClock = Mount.makeStream(
  "DomainVerifyProbeClock",
  { args: { running: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setInterval> | undefined
        const apply = (args: { readonly running: boolean }) => {
          if (args.running && timer === undefined) {
            timer = setInterval(() => Queue.offerUnsafe(queue, Message.Probed()), PROBE_MS)
          } else if (!args.running && timer !== undefined) {
            clearInterval(timer)
            timer = undefined
          }
        }
        apply(first)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearInterval(timer)))
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => apply(next))))
      })
    )
)

/** The ownership token for a new domain: the first 14 hex characters of its SHA-256. */
const MakeToken = Command.make("DomainVerifyToken", { args: { domain: Schema.String }, mode: "switch" }, ({ domain }) =>
  sha256Hex(domain).pipe(
    Effect.match({
      onSuccess: (hex) => Message.TokenReady({ domain, token: hex.slice(0, 14) }),
      onFailure: () => Message.TokenReady({ domain, token: "unavailable" })
    })
  )
)

const resolversNow = (model: { readonly pass: number; readonly phase: string; readonly tick: number; readonly from: number }): number => {
  if (model.phase !== "checking") return passAt(model.pass).resolvers
  const to = passAt(model.pass + 1).resolvers
  return model.from + Math.round(((to - model.from) * model.tick) / PROBES)
}

export const DomainVerify = Html.component({
  name: "DomainVerifyBlock",
  model: Schema.Struct({
    domain: Schema.String,
    token: Schema.String,
    /** Checks finished so far. */
    pass: Schema.Number,
    phase: Schema.Literals(["idle", "checking"]),
    /** Probes done in the running check. */
    tick: Schema.Number,
    /** Resolver count when the running check began. */
    from: Schema.Number,
    draft: Schema.String,
    error: Schema.String,
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    domain: DEMO_DOMAIN,
    token: DEMO_TOKEN,
    pass: 0,
    phase: "idle" as const,
    tick: 0,
    from: PASSES[0]!.resolvers,
    draft: "",
    error: "",
    notice: ""
  }),
  update: {
    CheckStarted: ($) =>
      $.model.phase === "checking" || $.model.domain === ""
        ? $.model
        : $.evolve({ phase: "checking" as const, tick: 0, from: resolversNow($.model), notice: "Checking your DNS records." }),
    Probed: ($) => {
      if ($.model.phase !== "checking") return $.model
      const tick = $.model.tick + 1
      if (tick < PROBES) return $.evolve({ tick })
      const pass = $.model.pass + 1
      const found = passAt(pass)
      const left = needFix(found)
      return $.evolve({
        pass,
        phase: "idle" as const,
        tick: 0,
        notice:
          left === 0
            ? `${$.model.domain} is live. All ${RESOLVERS} resolvers see the change.`
            : `${left} ${left === 1 ? "record needs" : "records need"} a fix. ${found.resolvers} of ${RESOLVERS} resolvers see the change.`
      })
    },
    Removed: ($) =>
      $.evolve({ domain: "", token: "", pass: 0, phase: "idle" as const, tick: 0, from: PASSES[0]!.resolvers, notice: "Domain removed." }),
    TypedDraft: ($, { value }) => $.evolve({ draft: value, error: "" }),
    SubmittedDraft: ($) => {
      const domain = normaliseDomain($.model.draft)
      if (!HOST.test(domain)) return $.evolve({ error: "Enter a domain such as book.harbourclinic.example." })
      return $.evolve({
        domain,
        token: "",
        pass: 0,
        phase: "idle" as const,
        tick: 0,
        from: PASSES[0]!.resolvers,
        draft: "",
        error: "",
        notice: `${domain} added. Copy its records to your DNS host, then check.`
      }).run(MakeToken.make({ domain }))
    },
    TokenReady: ($, { domain, token }) => ($.model.domain === domain ? $.evolve({ token }) : $.model)
  },
  view: (h, model) => {
    const checking = model.phase === "checking"
    const pass = passAt(model.pass)
    const left = needFix(pass)
    const live = left === 0
    const resolvers = resolversNow(model)
    const records = recordsFor(model.token === "" ? "generating" : model.token)

    const statusCell = (finding: Finding) => {
      if (checking) {
        return h.span.attr("class", "flex items-center gap-2 text-sm text-muted-foreground").children(
          Icon(h, RotateCwIcon, { size: 14, className: "motion-safe:animate-spin" }),
          "Checking"
        )
      }
      const [tone, icon, word] =
        finding.status === "valid"
          ? (["success", CircleCheckIcon, "Valid"] as const)
          : finding.status === "missing"
          ? (["warning", TriangleAlertIcon, "Not found"] as const)
          : (["danger", CircleXIcon, "Misconfigured"] as const)
      return h.span.attr("class", cn("flex items-center gap-2 text-sm", toneText[tone])).children(Icon(h, icon, { size: 14 }), word)
    }

    const header = h.div.attr("class", "px-5 pb-9 pt-5").children(
      h.h2.attr("class", "text-base font-semibold text-foreground").children("Custom domain"),
      h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children("Patients book on your own address instead of a Fernhill link.")
    )

    const empty = h.form
      .attr("class", "flex items-end gap-3 border-t border-border px-5 py-5")
      .attr("aria-label", "Add a domain")
      .on("submit", () => Message.SubmittedDraft())
      .children(
        h.div.attr("class", "flex min-w-0 flex-1 flex-col gap-2").children(
          h.label.attr("for", "domain-verify-input").attr("class", "text-sm font-medium text-foreground").children("Domain"),
          Input(h, { className: "h-10 font-mono text-base" })
            .attr("id", "domain-verify-input")
            .attr("placeholder", DEMO_DOMAIN)
            .attr("autocomplete", "off")
            .attr("autocapitalize", "none")
            .attr("spellcheck", "false")
            .attr("aria-invalid", model.error === "" ? undefined : "true")
            .attr("aria-describedby", model.error === "" ? undefined : "domain-verify-error")
            .value(model.draft)
            .on("input", ({ value }: { readonly value: string }) => Message.TypedDraft({ value }))
            .onMount(FocusOnMount({})),
          model.error === ""
            ? h.p.attr("class", "text-xs text-muted-foreground").children("Use a subdomain you own, without https://.")
            : h.p.attr("id", "domain-verify-error").attr("role", "alert").attr("class", cn("text-xs", toneText.danger)).children(model.error)
        ),
        Button(h, { className: "mb-6 h-10 px-5 font-semibold" }).attr("type", "submit").children("Add domain")
      )

    const table = [
      h.div
        .attr("role", "table")
        .attr("aria-label", "DNS records")
        .children(
          h.div
            .attr("role", "row")
            .attr("class", "grid grid-cols-[4.5rem_7rem_1fr_8.5rem] gap-x-3 border-y border-border px-5 py-2.5 text-xs text-muted-foreground")
            .children(
              h.span.attr("role", "columnheader").children("Type"),
              h.span.attr("role", "columnheader").children("Name"),
              h.span.attr("role", "columnheader").children("Value"),
              h.span.attr("role", "columnheader").children("Status")
            ),
          records.map((record, i) => {
            const finding = pass.findings[i]!
            return h.div
              .key(record.type)
              .attr("role", "row")
              .attr("class", "grid grid-cols-[4.5rem_7rem_1fr_8.5rem] items-start gap-x-3 px-5 pt-3")
              .children(
                h.span.attr("role", "cell").attr("class", "pt-2.5 font-mono text-xs font-medium text-foreground").children(record.type),
                h.span.attr("role", "cell").attr("class", "pt-2.5 font-mono text-xs text-foreground").children(record.name),
                h.div.attr("role", "cell").attr("class", "min-w-0").children(
                  CodeRow(h, {
                    key: `domain-verify-copy-${record.type}`,
                    text: record.value,
                    copy: record.value,
                    label: `Copy ${record.type} record value`,
                    className: "h-9",
                    textClassName: "text-xs"
                  }),
                  h.p.attr("class", "mb-2 mt-2 min-h-4 text-xs text-muted-foreground").children(checking ? "Looking this record up…" : finding.note)
                ),
                h.span.attr("role", "cell").attr("class", "pt-2.5").children(statusCell(finding))
              )
          })
        ),
      h.div.attr("class", "flex items-center justify-between gap-4 border-t border-border px-5 py-4").children(
        h.div.attr("class", "flex flex-col gap-2").children(
          h.p.attr("class", "text-sm font-medium text-foreground").children(
            checking
              ? "Checking your records"
              : live
              ? "Every record is valid"
              : `${left} ${left === 1 ? "record needs" : "records need"} a fix`
          ),
          h.div.attr("class", "flex items-center gap-6").children(
            h.div
              .attr("role", "progressbar")
              .attr("aria-label", "Resolvers that see the change")
              .attr("aria-valuemin", "0")
              .attr("aria-valuemax", String(RESOLVERS))
              .attr("aria-valuenow", String(resolvers))
              .attr("class", "h-1 w-24 overflow-hidden rounded-full bg-secondary/60")
              .children(
                h.div
                  .attr("class", cn("h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500", "bg-green-400"))
                  .style({ width: `${(resolvers / RESOLVERS) * 100}%` })
              ),
            h.span.attr("class", "flex items-center whitespace-pre text-xs text-muted-foreground").children(
              RollingNumber(h, { key: "domain-verify-resolvers", text: String(resolvers) }),
              ` of ${RESOLVERS} resolvers see the change`
            )
          )
        ),
        Button(h, { variant: "outline", className: "h-10 gap-2 px-4 font-semibold text-foreground", disabled: checking })
          .on("click", Message.CheckStarted())
          .children(Icon(h, RotateCwIcon, { size: 14, className: checking ? "motion-safe:animate-spin" : "" }), checking ? "Checking" : "Check again")
      )
    ]

    const domainRow = h.div.attr("class", "flex items-center justify-between gap-4 border-t border-border px-5 py-4").children(
      h.div.attr("class", "flex min-w-0 items-center gap-3").children(
        h.span
          .attr("class", "flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-sky-400")
          .attr("aria-hidden", "true")
          .children(Icon(h, GlobeIcon, { size: 18 })),
        h.div.attr("class", "flex min-w-0 flex-col").children(
          h.span.attr("class", "truncate font-mono text-sm font-medium text-foreground").children(model.domain),
          h.span.attr("class", "text-xs text-muted-foreground").children("DNS hosted at your domain registrar")
        )
      ),
      h.div.attr("class", "flex items-center gap-3").children(
        StatusPill(h, { tone: live ? "success" : "warning", className: "px-3.5 py-1 text-xs" }).children(live ? "Live" : "Waiting for DNS"),
        Button(h, { variant: "ghost", size: "icon-sm", className: "text-foreground" })
          .attr("aria-label", `Remove ${model.domain}`)
          .on("click", Message.Removed())
          .children(Icon(h, Trash2Icon, { size: 14 }))
      )
    )

    return Card(h, { className: "w-full overflow-hidden rounded-2xl" })
      .attr("aria-label", "Custom domain")
      .onMount(ProbeClock({ running: checking }))
      .children(
        header,
        ...(model.domain === "" ? [empty] : [domainRow, ...table]),
        h.p.attr("role", "status").attr("class", "sr-only").children(model.notice)
      )
  }
})
