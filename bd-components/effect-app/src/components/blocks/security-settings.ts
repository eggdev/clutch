// Account security: turn on two-factor sign-in step by step, change the
// password, and sign out devices you do not recognise.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RadioGroup } from "@/components/ui/radio-group"
import { Icon } from "@/lib/icons"
import { qrEncode, qrPath } from "@/lib/qr"
import { cn } from "@/lib/utils"
import KeyRoundNode from "lucide/dist/esm/icons/key-round.js"
import MessageSquareTextNode from "lucide/dist/esm/icons/message-square-text.js"
import { define, Check } from "@/lib/icons"
import {
  LaptopIcon,
  LockIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  TabletIcon,
  TriangleAlertIcon
} from "./_account"

const KeyRoundIcon = define("key-round", KeyRoundNode)
const MessageIcon = define("message-square-text", MessageSquareTextNode)

interface Device {
  readonly id: string
  readonly name: string
  readonly app: string
  readonly place: string
  readonly seen: string
  readonly kind: "laptop" | "phone" | "tablet"
  readonly flag?: "this" | "new"
}

const DEVICES: ReadonlyArray<Device> = [
  { id: "mac", name: "MacBook Air", app: "Chrome on macOS", place: "Bristol, UK", seen: "Active now", kind: "laptop", flag: "this" },
  { id: "win", name: "Windows desktop", app: "Edge on Windows", place: "Porto, Portugal", seen: "Today at 6:12 am", kind: "laptop", flag: "new" },
  { id: "pixel", name: "Pixel 8", app: "Fernhill for Android", place: "Bristol, UK", seen: "2 hours ago", kind: "phone" },
  { id: "tablet", name: "Front desk tablet", app: "Safari on iPadOS", place: "Harbour Street clinic", seen: "Yesterday at 5:40 pm", kind: "tablet" }
]

const DeviceSchema = Schema.Struct({ id: Schema.String })

const BACKUP_CODES = ["7Q4M-2KXD", "H8ZP-6NRT", "3WCF-9LBA", "KD2V-5YEG", "P6TJ-8QMU", "R9XA-4HNS", "M2LE-7CWK", "Y5BG-3TFP"] as const
const SETUP_KEY = "FERN 4K2Q 5XHT 7MPL"

const STEPS = ["Choose a method", "Confirm a code", "Keep backup codes"] as const

/** What an authenticator app reads from the QR code: the key (base32), the account and the issuer. */
const SETUP_URI = `otpauth://totp/Fernhill:you@example.com?secret=${SETUP_KEY.replaceAll(" ", "")}&issuer=Fernhill`
const QR_GRID = qrEncode(SETUP_URI)
const QR_SIZE = QR_GRID.length
const QR_PATH = qrPath(QR_GRID)

const strengthOf = (value: string): number => {
  if (value.length < 10) return 0
  let score = 1
  if (/[a-z]/i.test(value) && /\d/.test(value)) score++
  if (/[^a-z0-9]/i.test(value) || (/[a-z]/.test(value) && /[A-Z]/.test(value) && value.length >= 14)) score++
  return score
}
const STRENGTH_LABELS = ["Too short", "Weak", "Fair", "Good"] as const
const STRENGTH_BARS = ["bg-pink-400", "bg-violet-300", "bg-orange-400"] as const

const Message = UiSchema.TaggedEnum({
  OpenedSetup: {},
  ClosedSetup: {},
  PickedMethod: { method: Schema.String },
  Continued: {},
  WentBack: {},
  TypedCode: { value: Schema.String },
  ConfirmedCode: {},
  TurnedOn: {},
  TurnedOff: {},
  CopiedCodes: {},
  TogglePassword: {},
  TypedCurrent: { value: Schema.String },
  TypedNext: { value: Schema.String },
  SavedPassword: {},
  Revoked: { id: Schema.String },
  Undone: {},
  SignedOutOthers: {}
})

export const SecuritySettings = Html.component({
  name: "SecuritySettingsBlock",
  model: Schema.Struct({
    twoFactor: Schema.Boolean,
    method: Schema.String,
    step: Schema.Number,
    code: Schema.String,
    codeError: Schema.NullOr(Schema.String),
    copied: Schema.Boolean,
    passwordOpen: Schema.Boolean,
    current: Schema.String,
    next: Schema.String,
    passwordError: Schema.NullOr(Schema.String),
    changedToday: Schema.Boolean,
    devices: Schema.Array(DeviceSchema),
    undo: Schema.Array(DeviceSchema),
    notice: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({
    twoFactor: false,
    method: "app",
    step: 0,
    code: "",
    codeError: null,
    copied: false,
    passwordOpen: false,
    current: "",
    next: "",
    passwordError: null,
    changedToday: false,
    devices: DEVICES.map((d) => ({ id: d.id })),
    undo: [],
    notice: null
  }),
  update: {
    OpenedSetup: ($) => $.evolve({ step: 1, passwordOpen: false, code: "", codeError: null, copied: false, notice: null }),
    ClosedSetup: ($) => $.evolve({ step: 0, code: "", codeError: null }),
    PickedMethod: ($, { method }) => $.evolve({ method }),
    Continued: ($) => $.evolve({ step: 2, code: "", codeError: null }),
    WentBack: ($) => $.evolve({ step: Math.max(1, $.model.step - 1), codeError: null }),
    TypedCode: ($, { value }) => $.evolve({ code: value.replace(/\D/g, "").slice(0, 6), codeError: null }),
    ConfirmedCode: ($) =>
      $.model.code.length === 6
        ? $.evolve({ step: 3, codeError: null })
        : $.evolve({ codeError: "Enter the 6 digits the code shows." }),
    TurnedOn: ($) =>
      $.evolve({ twoFactor: true, step: 0, code: "", notice: "Two-factor sign-in is on.", undo: [] }),
    TurnedOff: ($) => $.evolve({ twoFactor: false, notice: "Two-factor sign-in is off.", undo: [] }),
    CopiedCodes: ($) => $.evolve({ copied: true }),
    TogglePassword: ($) =>
      $.evolve({ passwordOpen: !$.model.passwordOpen, step: 0, current: "", next: "", passwordError: null }),
    TypedCurrent: ($, { value }) => $.evolve({ current: value, passwordError: null }),
    TypedNext: ($, { value }) => $.evolve({ next: value, passwordError: null }),
    SavedPassword: ($) => {
      if ($.model.current === "") return $.evolve({ passwordError: "Enter your current password." })
      if ($.model.next.length < 10) return $.evolve({ passwordError: "The new password needs at least 10 characters." })
      return $.evolve({
        passwordOpen: false,
        current: "",
        next: "",
        passwordError: null,
        changedToday: true,
        notice: "Password changed.",
        undo: []
      })
    },
    Revoked: ($, { id }) => {
      const name = DEVICES.find((d) => d.id === id)?.name ?? "device"
      return $.evolve({
        devices: $.model.devices.filter((d) => d.id !== id),
        undo: [{ id }],
        notice: `Signed out ${name}.`
      })
    },
    Undone: ($) =>
      $.evolve({
        devices: DEVICES.filter((d) => $.model.devices.some((x) => x.id === d.id) || $.model.undo.some((x) => x.id === d.id)).map((d) => ({ id: d.id })),
        undo: [],
        notice: null
      }),
    SignedOutOthers: ($) => {
      const others = $.model.devices.filter((d) => d.id !== "mac")
      if (others.length === 0) return $.model
      return $.evolve({
        devices: $.model.devices.filter((d) => d.id === "mac"),
        undo: [],
        notice: `Signed out ${others.length} other ${others.length === 1 ? "device" : "devices"}.`
      })
    }
  },
  view: (h, model) => {
    const present = new Set(model.devices.map((d) => d.id))
    const others = DEVICES.filter((d) => d.flag !== "this" && present.has(d.id))

    const statusBadge = h.span
      .attr("class", cn("rounded-full px-2 py-0.5 text-xs font-medium", model.twoFactor ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"))
      .children(model.twoFactor ? "On" : "Off")

    const row = (icon: any, title: any, blurb: string, action: any) =>
      h.div.class("flex min-h-[4.1rem] items-center gap-4").children(
        h.span.attr("aria-hidden", "true").class("flex size-10 shrink-0 items-center justify-center text-foreground").children(icon),
        h.div.class("min-w-0 flex-1").children(h.p.class("flex items-center gap-2 text-sm font-medium").children(title), h.p.class("text-sm text-muted-foreground").children(blurb)),
        action
      )

    const circle = (i: number) => {
      const n = i + 1
      const done = model.step > n
      const active = model.step === n
      return h.li.key(`step-${n}`).attr("aria-current", active ? "step" : undefined).class("flex items-center gap-3 text-sm").children(
        done
          ? h.span.class("flex size-[22px] shrink-0 items-center justify-center rounded-full bg-emerald-400 text-background").children(Icon(h, Check, { className: "size-3" }), h.span.class("sr-only").children(", done"))
          : h.span
              .attr("aria-hidden", "true")
              .class(cn("flex size-[22px] shrink-0 items-center justify-center rounded-full border text-xs", active ? "border-foreground text-foreground" : "border-border text-muted-foreground"))
              .children(String(n)),
        h.span.class(active ? "font-medium text-foreground" : "text-muted-foreground").children(STEPS[i]!)
      )
    }

    const methodCard = (g: any, value: string, icon: any, title: string, blurb: string) =>
      h.label
        .key(value)
        .attr("for", `sec-method-${value}`)
        .class(
          cn(
            "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors",
            model.method === value ? "border-foreground/80" : "border-border hover:border-foreground/30"
          )
        )
        .children(
          Icon(h, icon, { className: "size-4 shrink-0" }),
          h.span.class("flex min-w-0 flex-1 flex-col").children(h.span.class("text-sm font-medium").children(title), h.span.class("text-xs text-muted-foreground").children(blurb)),
          g.item(value, { id: `sec-method-${value}` })
        )

    const stepBody = () => {
      switch (model.step) {
        case 1:
          return h.div.key("s1").class("flex flex-col gap-4").children(
            h.p.class("text-sm font-medium").children("How should codes reach you?"),
            RadioGroup(h, {
              key: "sec-method",
              value: model.method,
              onValueChange: (method) => Message.PickedMethod({ method }),
              className: "gap-3",
              attrs: { "aria-label": "How should codes reach you?" },
              view: (g) =>
                g.root().children(
                  methodCard(g, "app", KeyRoundIcon, "Authenticator app", "A code from an app on your phone. Works offline."),
                  methodCard(g, "text", MessageIcon, "Text message", "A code sent to +44 7700 900 412.")
                )
            }),
            h.div.class("flex items-center justify-between").children(
              Button(h, { variant: "ghost", className: "font-semibold text-foreground" }).on("click", Message.ClosedSetup()).children("Cancel"),
              Button(h).on("click", Message.Continued()).children("Continue")
            )
          )
        case 2:
          return h.div.key("s2").class("flex flex-col gap-4").children(
            h.div.class("flex gap-4").children(
              model.method === "app"
                ? h.div.class("shrink-0 self-start rounded-xl bg-white p-3").children(
                    h.svg
                      .attr("viewBox", `-2 -2 ${QR_SIZE + 4} ${QR_SIZE + 4}`)
                      .attr("role", "img")
                      .attr("aria-label", "QR code for the setup key. Scan it with an authenticator app, or type the key beside it.")
                      .attr("shape-rendering", "crispEdges")
                      .attr("class", "block size-36")
                      .children(h.path.attr("d", QR_PATH).attr("fill", "black"))
                  )
                : "",
              h.form
                .class("flex min-w-0 flex-1 flex-col gap-3")
                .on("submit", Message.ConfirmedCode(), { preventDefault: true })
                .children(
                  model.method === "app"
                    ? h.p.class("text-sm").children("Scan the code with your app, or type this key: ", h.code.class("font-mono text-sm").children(SETUP_KEY))
                    : h.p.class("text-sm").children("We sent a 6-digit code to +44 7700 900 412."),
                  h.label.attr("for", "sec-code").class("text-sm font-medium").children("6-digit code"),
                  h.div.class("flex items-center gap-3").children(
                    Input(h, { className: "w-32 font-mono text-base tracking-widest" })
                      .attr("id", "sec-code")
                      .attr("inputmode", "numeric")
                      .attr("autocomplete", "one-time-code")
                      .attr("maxlength", "6")
                      .attr("aria-invalid", model.codeError === null ? undefined : "true")
                      .attr("aria-describedby", model.codeError === null ? undefined : "sec-code-error")
                      .value(model.code)
                      .on("input", ({ value }) => Message.TypedCode({ value })),
                    Button(h).attr("type", "submit").children("Confirm")
                  ),
                  model.codeError === null ? "" : h.p.attr("id", "sec-code-error").attr("role", "alert").class("text-xs text-orange-300").children(model.codeError)
                )
            ),
            h.div.children(Button(h, { variant: "ghost", className: "font-semibold text-foreground" }).on("click", Message.WentBack()).children("Back"))
          )
        default:
          return h.div.key("s3").class("flex flex-col gap-4").children(
            h.p.class("text-sm text-muted-foreground").children("Each code works once. Keep them somewhere other than your phone."),
            h.ul.class("grid grid-cols-2 gap-x-4 gap-y-3 font-mono text-sm text-muted-foreground sm:grid-cols-4").attr("aria-label", "Backup codes").children(
              BACKUP_CODES.map((c) => h.li.key(c).class("px-3").children(c))
            ),
            h.div.class("flex items-center justify-between").children(
              Button(h, { variant: "ghost", className: "font-semibold text-foreground" }).on("click", Message.WentBack()).children("Back"),
              h.div.class("flex items-center gap-2").children(
                Button(h, { variant: "outline", className: "font-semibold" })
                  .on("click", Message.CopiedCodes())
                  .children(model.copied ? "Copied" : "Copy codes"),
                Button(h).on("click", Message.TurnedOn()).children("Turn on")
              )
            )
          )
      }
    }

    const setup =
      model.step > 0
        ? h.div
            .key("setup")
            .attr("role", "group")
            .attr("aria-label", "Turn on two-factor sign-in")
            .class("grid gap-6 rounded-xl border border-border p-6 sm:grid-cols-[11.5rem_1fr]")
            .children(h.ol.class("flex flex-col gap-5").children(STEPS.map((_, i) => circle(i))), stepBody())
        : ""

    const strength = strengthOf(model.next)
    const passwordForm = model.passwordOpen
      ? h.form
          .key("password-form")
          .class("flex flex-col gap-4 rounded-xl border border-border p-4")
          .on("submit", Message.SavedPassword(), { preventDefault: true })
          .children(
            h.div.class("grid gap-4 sm:grid-cols-2").children(
              h.div.class("flex flex-col gap-1.5").children(
                h.label.attr("for", "sec-current").class("text-sm font-medium").children("Current password"),
                Input(h, { className: "text-base" })
                  .attr("id", "sec-current")
                  .attr("type", "password")
                  .attr("autocomplete", "current-password")
                  .value(model.current)
                  .on("input", ({ value }) => Message.TypedCurrent({ value }))
              ),
              h.div.class("flex flex-col gap-1.5").children(
                h.label.attr("for", "sec-new").class("text-sm font-medium").children("New password"),
                Input(h, { className: "text-base" })
                  .attr("id", "sec-new")
                  .attr("type", "password")
                  .attr("autocomplete", "new-password")
                  .attr("aria-describedby", "sec-new-hint")
                  .value(model.next)
                  .on("input", ({ value }) => Message.TypedNext({ value })),
                model.next === ""
                  ? h.p.attr("id", "sec-new-hint").class("text-xs text-muted-foreground").children("Use 10 or more characters.")
                  : h.div.attr("id", "sec-new-hint").class("flex flex-col gap-1.5").children(
                      h.div.class("grid grid-cols-3 gap-1").attr("aria-hidden", "true").children(
                        STRENGTH_BARS.map((c, i) => h.span.key(`bar-${i}`).class(cn("h-1 rounded-full", i < strength ? c : "bg-muted")))
                      ),
                      h.p.class("text-xs text-muted-foreground").children(`Strength: ${STRENGTH_LABELS[strength]}`)
                    )
              )
            ),
            model.passwordError === null ? "" : h.p.attr("role", "alert").class("text-xs text-orange-300").children(model.passwordError),
            h.div.class("flex items-center justify-end gap-2").children(
              Button(h, { variant: "ghost", className: "font-semibold text-foreground" }).on("click", Message.TogglePassword()).children("Cancel"),
              Button(h).attr("type", "submit").children("Save password")
            )
          )
      : ""

    const deviceIcon = (d: Device) => (d.kind === "laptop" ? LaptopIcon : d.kind === "phone" ? SmartphoneIcon : TabletIcon)

    const deviceRow = (d: Device, i: number) =>
      h.li.key(d.id).class(cn("flex items-center gap-4 py-[0.9rem]", i > 0 && "border-t border-border")).children(
        h.span
          .attr("aria-hidden", "true")
          .class(cn("flex size-9 shrink-0 items-center justify-center rounded-lg", d.flag === "new" ? "bg-amber-500/15 text-amber-300" : "text-foreground"))
          .children(Icon(h, deviceIcon(d), { className: "size-4" })),
        h.div.class("min-w-0 flex-1").children(
          h.p.class("flex items-center gap-2 text-sm font-medium").children(
            d.name,
            d.flag === "this"
              ? h.span.class("rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-300").children("This device")
              : d.flag === "new"
                ? h.span.class("inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300").children(Icon(h, TriangleAlertIcon, { className: "size-3" }), "New location")
                : ""
          ),
          h.p.class("flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground").children(
            h.span.children(d.app),
            h.span.class("inline-flex items-center gap-1").children(Icon(h, MapPinIcon, { className: "size-3" }), d.place),
            h.span.children(d.seen)
          )
        ),
        d.flag === "this"
          ? ""
          : Button(h, { variant: "outline", size: "sm", className: "text-sm font-semibold" })
              .attr("aria-label", `Revoke ${d.name}`)
              .on("click", Message.Revoked({ id: d.id }))
              .children("Revoke")
      )

    return h.section
      .class("w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "security-settings-title")
      .children(
        h.header.class("border-b border-border px-5 py-4").children(
          h.h2.attr("id", "security-settings-title").class("text-base font-semibold").children("Security for Amara Osei"),
          h.p.class("text-sm text-muted-foreground").children("amara@harbourstreet.clinic")
        ),
        h.div.class("flex flex-col gap-4 px-5 pb-12 pt-5").children(
          row(
            Icon(h, ShieldCheckIcon, { className: "size-4" }),
            ["Two-factor sign-in", statusBadge],
            model.twoFactor
              ? `Codes come from your ${model.method === "app" ? "authenticator app" : "text message"}.`
              : "Ask for a code as well as your password when you sign in.",
            model.twoFactor
              ? Button(h, { variant: "outline", className: "font-semibold" }).on("click", Message.TurnedOff()).children("Turn off")
              : model.step > 0
                ? Button(h).on("click", Message.ClosedSetup()).children("Close setup")
                : Button(h).on("click", Message.OpenedSetup()).children("Enable")
          ),
          setup,
          row(
            Icon(h, LockIcon, { className: "size-4" }),
            "Password",
            `Last changed ${model.changedToday ? "today" : "Jul 14, 2026"}`,
            Button(h, { variant: "outline", className: "font-semibold" })
              .attr("aria-expanded", model.passwordOpen ? "true" : "false")
              .on("click", Message.TogglePassword())
              .children(model.passwordOpen ? "Cancel" : "Change")
          ),
          passwordForm,
          h.div.class("mt-3 flex items-start justify-between gap-4").children(
            h.div.children(h.h3.class("text-sm font-semibold").children("Signed-in devices"), h.p.class("text-sm text-muted-foreground").children("Sign out any device you do not recognise.")),
            Button(h, { variant: "ghost", disabled: others.length === 0, className: "font-semibold text-foreground" })
              .on("click", Message.SignedOutOthers())
              .children("Sign out all others")
          ),
          h.ul.attr("aria-label", "Signed-in devices").class("-mt-2 flex flex-col").children(DEVICES.filter((d) => present.has(d.id)).map(deviceRow)),
          h.div.attr("role", "status").class("flex items-center gap-3 text-sm text-muted-foreground").children(
            model.notice ?? "",
            model.undo.length > 0 ? Button(h, { variant: "ghost", size: "sm", className: "font-semibold text-foreground" }).on("click", Message.Undone()).children("Undo") : ""
          )
        )
      )
  }
})
