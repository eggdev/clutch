// API keys: create a scoped key, copy its secret once, and revoke keys nobody
// uses. The secret is drawn with `crypto.getRandomValues`, held only until the
// reader says they saved it, and masked from then on.
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { ChevronDown, ChevronUp, Icon, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheckIcon, TriangleAlertIcon } from "./_account"
import {
  CodeRow,
  FocusOnMount,
  KeyRoundIcon,
  MonoTag,
  Segmented,
  StatusPill,
  ago,
  dayWord,
  daysSince,
  formatDay,
  randomToken,
  toneText
} from "./_devtools"
import { RollingNumber } from "./_roll"

const SCOPES = [
  { id: "bookings:read", note: "See bookings and open slots" },
  { id: "bookings:write", note: "Create, move and cancel bookings" },
  { id: "patients:read", note: "See patient names and contact details" },
  { id: "messages:send", note: "Send reminders by text and email" },
  { id: "reports:read", note: "Export visit and revenue reports" }
] as const

/** A key nobody has used for this many days is flagged as a candidate to revoke. */
const UNUSED_DAYS = 90

const Env = Schema.Literals(["live", "test"])

const ApiKey = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  env: Env,
  /** The last four characters of the secret: all that is kept once it is hidden. */
  suffix: Schema.String,
  scopes: Schema.Array(Schema.String),
  /** When the key was last used, or `null` if never. */
  used: Schema.NullOr(Schema.Number),
  created: Schema.Number,
  creator: Schema.String,
  calls: Schema.Number
})
type ApiKey = typeof ApiKey.Type

const initialKeys: ReadonlyArray<ApiKey> = [
  { id: "k1", name: "Booking page widget", env: "live", suffix: "3f9a", scopes: ["bookings:read", "bookings:write"], used: ago({ minutes: 12 }), created: Date.UTC(2026, 7, 4), creator: "Priya Natarajan", calls: 18420 },
  { id: "k2", name: "Reminder sender", env: "live", suffix: "b21e", scopes: ["patients:read", "messages:send"], used: ago({ days: 1 }), created: Date.UTC(2026, 4, 12), creator: "Tom Okafor", calls: 6310 },
  { id: "k3", name: "Monthly report export", env: "live", suffix: "70cd", scopes: ["reports:read"], used: ago({ days: 143 }), created: Date.UTC(2026, 0, 2), creator: "Ana Ruiz", calls: 0 },
  { id: "k4", name: "Staging checks", env: "test", suffix: "a71c", scopes: ["bookings:read", "bookings:write", "patients:read"], used: ago({ days: 3 }), created: Date.UTC(2026, 8, 20), creator: "Priya Natarajan", calls: 912 }
]

const Message = UiSchema.TaggedEnum({
  OpenedForm: {},
  ClosedForm: {},
  TypedName: { value: Schema.String },
  PickedEnv: { value: Schema.String },
  ToggledScope: { id: Schema.String, on: Schema.Boolean },
  Submitted: {},
  Generated: { token: Schema.String },
  SavedSecret: {},
  ToggledRow: { id: Schema.String },
  AskedRevoke: { id: Schema.String },
  KeptKey: {},
  Revoked: { id: Schema.String }
})

/** The secret itself: 32 random characters behind an `fh_<env>_` prefix. */
const MakeSecret = Command.make("ApiKeysMakeSecret", { args: {} }, () =>
  randomToken(32).pipe(Effect.map((token) => Message.Generated({ token })))
)

const fieldLabel = "text-sm font-medium text-foreground"

export const ApiKeys = Html.component({
  name: "ApiKeysBlock",
  model: Schema.Struct({
    keys: Schema.Array(ApiKey),
    creating: Schema.Boolean,
    name: Schema.String,
    env: Env,
    scopes: Schema.Array(Schema.String),
    nameError: Schema.Boolean,
    scopeError: Schema.Boolean,
    expanded: Schema.String,
    revoking: Schema.String,
    /** The new key's whole secret, shown once. `null` once saved or before any key is made. */
    secret: Schema.NullOr(Schema.Struct({ name: Schema.String, value: Schema.String })),
    notice: Schema.String,
    nextId: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    keys: initialKeys,
    creating: false,
    name: "",
    env: "test" as const,
    scopes: ["bookings:read"],
    nameError: false,
    scopeError: false,
    expanded: "",
    revoking: "",
    secret: null,
    notice: "",
    nextId: 5
  }),
  update: {
    OpenedForm: ($) => ($.model.secret === null ? $.evolve({ creating: true, notice: "" }) : $.model),
    ClosedForm: ($) => $.evolve({ creating: false, name: "", env: "test" as const, scopes: ["bookings:read"], nameError: false, scopeError: false }),
    TypedName: ($, { value }) => $.evolve({ name: value, nameError: false }),
    PickedEnv: ($, { value }) => $.evolve({ env: value === "live" ? ("live" as const) : ("test" as const) }),
    ToggledScope: ($, { id, on }) =>
      $.evolve({
        scopes: on ? [...$.model.scopes.filter((s) => s !== id), id] : $.model.scopes.filter((s) => s !== id),
        scopeError: false
      }),
    Submitted: ($) => {
      const nameError = $.model.name.trim() === ""
      const scopeError = $.model.scopes.length === 0
      return nameError || scopeError ? $.evolve({ nameError, scopeError }) : $.run(MakeSecret.make({}))
    },
    Generated: ($, { token }) => {
      const m = $.model
      if (!m.creating) return m
      const value = `fh_${m.env}_${token}`
      const key: ApiKey = {
        id: `k${m.nextId}`,
        name: m.name.trim(),
        env: m.env,
        suffix: token.slice(-4),
        scopes: SCOPES.map((s) => s.id).filter((id) => m.scopes.includes(id)),
        used: null,
        created: ago({}),
        creator: "Priya Natarajan",
        calls: 0
      }
      return $.evolve({
        keys: [key, ...m.keys],
        nextId: m.nextId + 1,
        creating: false,
        name: "",
        env: "test" as const,
        scopes: ["bookings:read"],
        secret: { name: key.name, value },
        notice: `${key.name} created. Copy the secret now.`
      })
    },
    SavedSecret: ($) => $.evolve({ secret: null, notice: "Secret hidden. Only the last four characters are kept." }),
    ToggledRow: ($, { id }) => $.evolve({ expanded: $.model.expanded === id ? "" : id, revoking: "" }),
    AskedRevoke: ($, { id }) => $.evolve({ revoking: id }),
    KeptKey: ($) => $.evolve({ revoking: "" }),
    Revoked: ($, { id }) => {
      const key = $.model.keys.find((k) => k.id === id)
      return $.evolve({
        keys: $.model.keys.filter((k) => k.id !== id),
        expanded: "",
        revoking: "",
        notice: key === undefined ? "" : `${key.name} revoked. Anything still using it stops working.`
      })
    }
  },
  view: (h, model) => {
    const active = model.keys.length

    const form = h.form
      .attr("class", "flex flex-col gap-5 border-t border-border px-5 py-5")
      .attr("aria-label", "Create an API key")
      .on("submit", () => Message.Submitted())
      .children(
        h.div.attr("class", "grid grid-cols-[1fr_auto] items-start gap-x-6").children(
          h.div.attr("class", "flex min-w-0 flex-col gap-2").children(
            h.label.attr("for", "api-keys-name").attr("class", fieldLabel).children("Key name"),
            Input(h, { className: "h-10 text-base" })
              .attr("id", "api-keys-name")
              .attr("placeholder", "Front desk tablet")
              .attr("autocomplete", "off")
              .attr("aria-invalid", model.nameError ? "true" : undefined)
              .attr("aria-describedby", model.nameError ? "api-keys-name-error" : undefined)
              .value(model.name)
              .on("input", ({ value }: { readonly value: string }) => Message.TypedName({ value }))
              .onMount(FocusOnMount({})),
            model.nameError
              ? h.p.attr("id", "api-keys-name-error").attr("role", "alert").attr("class", cn("text-xs", toneText.danger)).children("Name the key so you can tell it apart later.")
              : ""
          ),
          h.div.attr("class", "flex flex-col gap-2").children(
            h.span.attr("class", fieldLabel).children("Environment"),
            Segmented(h, {
              key: "api-keys-env",
              label: "Environment",
              value: model.env,
              options: [
                { value: "test", label: "Test" },
                { value: "live", label: "Live" }
              ],
              onChange: (value) => Message.PickedEnv({ value })
            })
          )
        ),
        h.fieldset.attr("class", "flex flex-col gap-3").attr("aria-describedby", model.scopeError ? "api-keys-scope-error" : undefined).children(
          h.legend.attr("class", cn(fieldLabel, "mb-3")).children("Scopes"),
          h.div.attr("class", "grid grid-cols-2 gap-x-6 gap-y-4").children(
            SCOPES.map((scope) => {
              const id = `api-keys-scope-${scope.id.replace(":", "-")}`
              return h.label.key(id).attr("for", id).attr("class", "flex cursor-pointer items-start gap-2.5").children(
                Checkbox(h, {
                  key: id,
                  id,
                  checked: model.scopes.includes(scope.id),
                  className: "mt-0.5",
                  onCheckedChange: (on) => Message.ToggledScope({ id: scope.id, on })
                }),
                h.span.attr("class", "flex min-w-0 flex-col gap-0.5").children(
                  h.span.attr("class", "font-mono text-xs font-medium text-foreground").children(scope.id),
                  h.span.attr("class", "text-xs text-muted-foreground").children(scope.note)
                )
              )
            })
          ),
          model.scopeError
            ? h.p.attr("id", "api-keys-scope-error").attr("role", "alert").attr("class", cn("text-xs", toneText.danger)).children("Pick at least one scope.")
            : ""
        ),
        h.div.attr("class", "flex items-center justify-end gap-2").children(
          Button(h, { variant: "ghost", className: "h-10 px-4 font-semibold text-foreground" }).on("click", Message.ClosedForm()).children("Cancel"),
          Button(h, { className: "h-10 px-5 font-semibold" }).attr("type", "submit").children("Create key")
        )
      )

    const reveal = (secret: { readonly name: string; readonly value: string }) =>
      h.section
        .attr("aria-label", "New secret")
        .attr("class", "flex flex-col gap-3 border-t border-border bg-success/10 px-5 py-5")
        .children(
          h.h3.attr("class", "flex items-center gap-2 text-sm font-semibold text-foreground").children(
            Icon(h, CircleCheckIcon, { size: 15, className: toneText.success }),
            `${secret.name} is ready`
          ),
          h.p.attr("class", "text-sm text-muted-foreground").children("Copy the secret now. Fernhill shows it only once."),
          CodeRow(h, { key: "api-keys-secret-copy", text: secret.value, copy: secret.value, label: "Copy secret", labelled: true, className: "h-11" }),
          h.div.attr("class", "flex justify-end").children(
            Button(h, { variant: "secondary", className: "font-semibold text-foreground" }).on("click", Message.SavedSecret()).children("I saved it")
          )
        )

    const row = (k: ApiKey) => {
      const open = model.expanded === k.id
      const idle = k.used === null ? null : daysSince(k.used)
      const stale = idle !== null && idle >= UNUSED_DAYS
      const detailsId = `api-keys-details-${k.id}`
      return h.li.key(k.id).attr("class", "px-5 py-3.5").children(
        h.div.attr("class", "flex items-start justify-between gap-4").children(
          h.div.attr("class", "flex min-w-0 flex-col").children(
            h.div.attr("class", "flex flex-wrap items-center gap-2").children(
              h.span.attr("class", "text-[0.9375rem] font-medium leading-6 text-foreground").children(k.name),
              StatusPill(h, { tone: k.env === "live" ? "success" : "info", className: "h-[1.375rem]" }).children(k.env === "live" ? "Live" : "Test"),
              stale
                ? StatusPill(h, { tone: "warning", className: "h-[1.375rem]" }).children(Icon(h, TriangleAlertIcon, { size: 12 }), `Unused for ${idle} days`)
                : ""
            ),
            h.span.attr("class", "font-mono text-xs leading-5 text-muted-foreground").children(`fh_${k.env}_••••${k.suffix}`),
            h.ul.attr("aria-label", `Scopes of ${k.name}`).attr("class", "mt-1 flex flex-wrap gap-2").children(
              k.scopes.map((scope) => h.li.key(scope).children(MonoTag(h).children(scope)))
            )
          ),
          h.div.attr("class", "flex shrink-0 items-start gap-5").children(
            h.div.attr("class", "flex flex-col text-right text-[0.8125rem] leading-4 text-muted-foreground").children(
              h.span.attr("class", cn(stale && toneText.warning)).children(k.used === null ? "Never used" : `Used ${dayWord(idle ?? 0)}`),
              h.span.children(`Created ${formatDay(k.created)}`)
            ),
            Button(h, { variant: "ghost", size: "icon-sm", className: "-my-1" })
              .attr("aria-label", `${open ? "Hide" : "Show"} details for ${k.name}`)
              .attr("aria-expanded", open ? "true" : "false")
              .attr("aria-controls", detailsId)
              .on("click", Message.ToggledRow({ id: k.id }))
              .children(Icon(h, open ? ChevronUp : ChevronDown, { size: 16 }))
          )
        ),
        open
          ? h.div.attr("id", detailsId).attr("class", "mt-4 flex items-end justify-between gap-4").children(
            h.dl.attr("class", "flex gap-6 text-xs").children(
              h.div.children(h.dt.attr("class", "text-muted-foreground").children("Created by"), h.dd.attr("class", "mt-0.5 text-[0.8125rem] text-foreground").children(k.creator)),
              h.div.children(h.dt.attr("class", "text-muted-foreground").children("Calls, last 7 days"), h.dd.attr("class", "mt-0.5 text-[0.8125rem] tabular-nums text-foreground").children(k.calls.toLocaleString("en-US")))
            ),
            model.revoking === k.id
              ? h.div.attr("class", "flex items-center gap-2").children(
                Button(h, { variant: "ghost", className: "font-semibold text-foreground" }).on("click", Message.KeptKey()).children("Keep key"),
                Button(h, { className: "border border-destructive bg-destructive font-semibold text-destructive-foreground hover:bg-destructive/90" })
                  .on("click", Message.Revoked({ id: k.id }))
                  .children("Revoke now")
              )
              : Button(h, { variant: "outline", className: "font-semibold text-foreground" })
                .attr("aria-label", `Revoke ${k.name}`)
                .on("click", Message.AskedRevoke({ id: k.id }))
                .children("Revoke")
          )
          : ""
      )
    }

    return Card(h, { className: "w-full overflow-hidden rounded-2xl" }).attr("aria-label", "API keys").children(
      h.div.attr("class", "flex items-start justify-between gap-6 px-5 pb-6 pt-5").children(
        h.div.attr("class", "min-w-0").children(
          h.h2.attr("class", "flex items-center gap-2.5 text-base font-semibold text-foreground").children(
            Icon(h, KeyRoundIcon, { size: 14, className: "text-sky-400" }),
            "API keys"
          ),
          h.p.attr("class", "mt-1 max-w-[28.5rem] text-sm text-muted-foreground").children(
            "Keys act as your clinic group. Keep them on your server, never in a browser or in source control."
          )
        ),
        h.div.attr("class", "flex shrink-0 items-center gap-4").children(
          h.span.attr("class", "flex items-baseline gap-1 text-sm text-muted-foreground").attr("aria-live", "polite").children(
            RollingNumber(h, { key: "api-keys-count", text: String(active), className: "font-semibold text-foreground" }),
            "active"
          ),
          // A new secret stays on screen until it is saved, so the button waits.
          Button(h, { className: "h-10 gap-2 px-4 font-semibold", disabled: model.creating || model.secret !== null })
            .on("click", Message.OpenedForm())
            .children(Icon(h, Plus, { size: 14 }), "Create key")
        )
      ),
      model.creating ? form : model.secret === null ? "" : reveal(model.secret),
      model.keys.length === 0
        ? h.p.attr("class", "border-t border-border px-5 py-10 text-center text-sm text-muted-foreground").children("No keys yet. Create one to connect a tool.")
        : h.ul.attr("aria-label", "Keys").attr("class", "border-t border-border py-2").children(model.keys.map(row)),
      h.p.attr("role", "status").attr("class", "sr-only").children(model.notice)
    )
  }
})
