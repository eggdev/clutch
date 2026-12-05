import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { OtpInput } from "@/components/ui/ix-otp-input"
import { Check, Copy } from "@/lib/icons"
import { qrEncode, qrPath } from "@/lib/qr"
import { cn } from "@/lib/utils"
import {
  CircleCheckIcon,
  CopyText,
  DownloadIcon,
  DownloadText,
  FocusTitle,
  Icon,
  makeTimer,
  seeded,
  SmartphoneIcon
} from "./_auth-ui"

// Two-factor setup: scan a code into an authenticator, confirm six digits and
// save backup codes before two-factor sign-in turns on. The square is a real
// QR code of the otpauth:// setup URI (`@/lib/qr`), so an authenticator app
// can scan it; the sample authenticator code is 482 913, and nothing leaves
// the page.

const SECRET = "FHLC 7Q2M WX4K RZTA"
const SAMPLE_CODE = "482913"
const STEPS = ["Scan", "Confirm", "Save codes"] as const
const COPIED_TICKS = 2

// ----- The setup code ------------------------------------------------------

/** What an authenticator app reads from the QR code: the key, the account and the issuer. */
const SETUP_URI = `otpauth://totp/Fernhill:you@example.com?secret=${SECRET.replaceAll(" ", "")}&issuer=Fernhill`
const QR_GRID = qrEncode(SETUP_URI)
const QR_SIZE = QR_GRID.length
const QR_PATH = qrPath(QR_GRID)

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"
const BACKUP_CODES: ReadonlyArray<string> = (() => {
  const rand = seeded(`${SECRET}-backup`)
  const pick = () => ALPHABET[Math.floor(rand() * ALPHABET.length)]!
  return Array.from({ length: 10 }, () => `${Array.from({ length: 4 }, pick).join("")}-${Array.from({ length: 4 }, pick).join("")}`)
})()
const CODES_TEXT = `Fernhill backup codes\nEach code signs you in once.\n\n${BACKUP_CODES.map((c, i) => `${i + 1}. ${c}`).join("\n")}\n`

// ----- Component -----------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Continued: {},
  CodeEdited: { value: Schema.String },
  Verified: { value: Schema.NullOr(Schema.String) },
  WentBack: {},
  CopiedKey: {},
  CopiedCodes: {},
  Downloaded: {},
  Saved: { on: Schema.Boolean },
  TurnedOn: {},
  Ticked: {},
  Restarted: {}
})

const Timer = makeTimer("TwoFactorTimer", Message.Ticked())

export const TwoFactorSetup = Html.component({
  name: "TwoFactorSetupBlock",
  model: Schema.Struct({
    step: Schema.Number,
    code: Schema.String,
    error: Schema.NullOr(Schema.String),
    keyLeft: Schema.Number,
    keySeq: Schema.Number,
    codesLeft: Schema.Number,
    codesSeq: Schema.Number,
    downloadSeq: Schema.Number,
    saved: Schema.Boolean,
    focusSeq: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    step: 0,
    code: "",
    error: null,
    keyLeft: 0,
    keySeq: 0,
    codesLeft: 0,
    codesSeq: 0,
    downloadSeq: 0,
    saved: false,
    focusSeq: 0
  }),
  update: {
    Continued: ($) => $.evolve({ step: 1, error: null }),
    CodeEdited: ($, { value }) => $.evolve({ code: value, error: null }),
    Verified: ($, { value }) => {
      const code = value ?? $.model.code
      if (code.length < 6) return $.evolve({ error: "Enter all six digits." })
      if (code !== SAMPLE_CODE) {
        return $.evolve({ error: "That code did not match. Codes change every 30 seconds, so use the newest one." })
      }
      return $.evolve({ code, step: 2, error: null, focusSeq: (n) => n + 1 })
    },
    WentBack: ($) => $.evolve({ step: Math.max(0, $.model.step - 1), error: null, focusSeq: (n) => n + 1 }),
    CopiedKey: ($) => $.evolve({ keyLeft: COPIED_TICKS, keySeq: (n) => n + 1 }),
    CopiedCodes: ($) => $.evolve({ codesLeft: COPIED_TICKS, codesSeq: (n) => n + 1 }),
    Downloaded: ($) => $.evolve({ downloadSeq: (n) => n + 1 }),
    Saved: ($, { on }) => $.evolve({ saved: on }),
    TurnedOn: ($) => ($.model.saved ? $.evolve({ step: 3, focusSeq: (n) => n + 1 }) : $.model),
    Ticked: ($) => $.evolve({ keyLeft: Math.max(0, $.model.keyLeft - 1), codesLeft: Math.max(0, $.model.codesLeft - 1) }),
    Restarted: ($) =>
      $.evolve({ step: 0, code: "", error: null, keyLeft: 0, codesLeft: 0, saved: false, focusSeq: (n) => n + 1 })
  },
  view: (h, model) => {
    const step = model.step
    const title = (text: string, extra?: string) =>
      h.h2
        .class(cn("text-lg font-medium leading-7 tracking-tight outline-none", extra))
        .attr("data-step-title", step === 1 ? undefined : "")
        .attr("tabindex", "-1")
        .children(text)
    const lede = (text: string) => h.p.class("mt-1 text-sm leading-5 text-muted-foreground").children(text)

    const copyButton = (label: string, copied: boolean, message: any, extra?: string) =>
      Button(h, { variant: "outline", size: "sm", className: cn("font-semibold", extra) })
        .on("click", message)
        .attr("aria-live", "polite")
        .children(Icon(h, copied ? Check : Copy, { className: "size-3.5" }), copied ? "Copied" : label)

    // ----- Progress ------------------------------------------------------
    const progress = h.ol
      .class("mt-3 grid grid-cols-3 gap-2")
      .attr("aria-label", "Setup steps")
      .children(
        STEPS.map((label, i) => {
          const reached = i <= step
          const done = i < step || step === 3
          return h.li
            .key(`step-${label}`)
            .class("flex flex-col gap-2")
            .attr("aria-current", i === step && step < 3 ? "step" : undefined)
            .children(
              h.span
                .class("block h-[3px] overflow-hidden rounded-full")
                .attr("aria-hidden", "true")
                .children(
                  h.span.class(
                    cn(
                      "block h-full origin-left rounded-full bg-sky-400 transition-transform duration-slow motion-reduce:transition-none",
                      reached ? "scale-x-100" : "scale-x-0"
                    )
                  )
                ),
              h.span
                .class(cn("text-xs", i === step || step === 3 ? "font-medium text-foreground" : "text-muted-foreground"))
                .children(`${i + 1}. ${label}`, done ? h.span.class("sr-only").children(", done") : "")
            )
        })
      )

    // ----- Steps ---------------------------------------------------------
    const scan = h.div.key("scan").class("flex flex-col").children(
      title("Scan this code"),
      lede("Open an app that makes time-based codes and add a new account with your camera."),
      h.div.class("mt-5 flex items-start gap-6").children(
        h.div.class("shrink-0 rounded-lg bg-white p-4").children(
          h.svg
            .attrs({
              viewBox: `0 0 ${QR_SIZE} ${QR_SIZE}`,
              class: "block size-32",
              role: "img",
              "aria-label": "QR code for the setup key. Scan it with an authenticator app, or type the key below.",
              "shape-rendering": "crispEdges"
            })
            .children(h.path.attrs({ d: QR_PATH, class: "fill-black" }))
        ),
        h.ul.class("mt-1 flex flex-col gap-3 text-sm").children(
          ["An authenticator app on your phone", "A password manager that keeps codes", "A desktop app for time-based codes"].map((text) =>
            h.li.key(text).class("flex items-center gap-3").children(
              Icon(h, SmartphoneIcon, { className: "size-4 shrink-0 text-sky-400" }),
              text
            )
          )
        )
      ),
      h.div.class("mt-5 rounded-lg border border-border bg-background/40 p-3.5").children(
        h.p.class("text-sm text-muted-foreground").children("Cannot scan? Type this key into the app instead."),
        h.div.class("mt-3 flex items-center justify-between gap-3").children(
          h.code.class("font-mono text-sm font-semibold tracking-wide").attr("aria-label", "Setup key").children(SECRET),
          copyButton("Copy", model.keyLeft > 0, Message.CopiedKey()).onMount(CopyText({ seq: model.keySeq, text: SECRET.replaceAll(" ", "") }))
        )
      ),
      Button(h, { className: "mt-5 w-full" }).on("click", Message.Continued()).children("I added it, continue")
    )

    const confirm = h.form
      .key("confirm")
      .class("flex flex-col")
      .on("submit", Message.Verified({ value: null }), { preventDefault: true })
      .children(
        title("Enter the code from the app"),
        lede("The app now shows a six-digit code for Fernhill. Type it here before it changes."),
        h.div.class("mt-5").children(
          OtpInput(h, {
            key: "two-factor-otp",
            label: "Six-digit code from your authenticator app",
            autoFocus: true,
            defaultValue: model.code,
            fill: true,
            status: model.error === null ? "idle" : "error",
            errorMessage: model.error ?? "",
            onChange: (value) => Message.CodeEdited({ value }),
            onComplete: (value) => Message.Verified({ value })
          })
        ),
        h.p.class("mt-4 text-sm text-muted-foreground").children("Sample code for this demo: 482 913"),
        h.div.class("mt-16 flex items-center justify-between gap-3").children(
          Button(h, { variant: "outline" }).on("click", Message.WentBack()).children("Back"),
          Button(h).attr("type", "submit").children("Confirm code")
        )
      )

    const codes = h.div.key("codes").class("flex flex-col").children(
      title("Save your backup codes"),
      lede("If you lose your phone, each code signs you in once. Keep them somewhere other than the phone."),
      h.ol
        .class("mt-5 grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-border bg-background/40 p-4 font-mono text-sm")
        .attr("aria-label", "Backup codes")
        .children(
          BACKUP_CODES.map((code, i) =>
            h.li.key(code).class("flex items-baseline gap-3").children(
              h.span.class("w-5 text-right text-muted-foreground tabular-nums").attr("aria-hidden", "true").children(String(i + 1)),
              code
            )
          )
        ),
      h.div.class("mt-3 flex gap-2").children(
        copyButton("Copy all", model.codesLeft > 0, Message.CopiedCodes()).onMount(
          CopyText({ seq: model.codesSeq, text: CODES_TEXT })
        ),
        Button(h, { variant: "outline", size: "sm", className: "font-semibold" })
          .on("click", Message.Downloaded())
          .onMount(DownloadText({ seq: model.downloadSeq, name: "fernhill-backup-codes.txt", text: CODES_TEXT }))
          .children(Icon(h, DownloadIcon, { className: "size-3.5" }), "Download")
      ),
      h.div.class("mt-9 flex items-center gap-2.5").children(
        Checkbox(h, {
          key: "two-factor-saved",
          id: "two-factor-saved",
          checked: model.saved,
          onCheckedChange: (on) => Message.Saved({ on })
        }),
        h.label.attr("for", "two-factor-saved").class("cursor-pointer text-sm").children("I saved these codes somewhere safe")
      ),
      h.div.class("mt-5 flex items-center justify-between gap-3").children(
        Button(h, { variant: "outline" }).on("click", Message.WentBack()).children("Back"),
        Button(h, { disabled: !model.saved }).on("click", Message.TurnedOn()).children("Turn on two-factor")
      )
    )

    const done = h.div.key("done").class("flex flex-col items-center py-6 text-center").attr("role", "status").children(
      h.span
        .class("flex size-11 items-center justify-center rounded-full bg-green-400/15 text-green-400")
        .attr("aria-hidden", "true")
        .children(Icon(h, CircleCheckIcon, { className: "size-5" })),
      title("Two-factor sign-in is on", "mt-4"),
      h.p
        .class("mt-1 max-w-sm text-sm leading-5 text-muted-foreground")
        .children(`From now on Fernhill asks for a code from your app after your password. Backup codes left: ${BACKUP_CODES.length}.`),
      Button(h, { variant: "outline", className: "mt-6" }).on("click", Message.Restarted()).children("Start again")
    )

    return h.section
      .class("mx-auto w-full max-w-[32rem] overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "two-factor-title")
      .onMount(FocusTitle({ seq: model.focusSeq }))
      .children(
        h.header.class("border-b border-border px-5 pb-4 pt-5").children(
          h.h1.attr("id", "two-factor-title").class("text-base font-medium leading-6").children("Two-factor sign-in"),
          progress
        ),
        h.div
          .class("p-5")
          .onMount(Timer({ on: model.keyLeft > 0 || model.codesLeft > 0, ms: 1000 }))
          .children(step === 0 ? scan : step === 1 ? confirm : step === 2 ? codes : done)
      )
  }
})
