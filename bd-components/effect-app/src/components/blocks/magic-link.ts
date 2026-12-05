import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Copy } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  AuthField,
  Building2Icon,
  CircleCheckIcon,
  CopyText,
  emailProblem,
  fieldProps,
  FocusTitle,
  Icon,
  LogoTile,
  MailIcon,
  MailOpenIcon,
  makeTimer,
  OrDivider,
  ShieldCheckIcon,
  suggestEmail
} from "./_auth-ui"

// Magic link sign-in: ask for a sign-in link by email, fix a mistyped
// address (a near miss of a common domain gets a suggested correction), then
// open the inbox or resend after a cooldown. No mail is sent: every step
// resolves on this page.

const RESEND_SECONDS = 30
const SUBJECT = "Your Fernhill sign-in link"

const Message = UiSchema.TaggedEnum({
  Edited: { value: Schema.String },
  Submitted: {},
  AcceptedSuggestion: {},
  ResentLink: {},
  ChangedEmail: {},
  CopiedSubject: {},
  Ticked: {},
  UsedWorkAccount: {},
  UsedSso: {},
  Restarted: {}
})

const Timer = makeTimer("MagicLinkTimer", Message.Ticked())

const Envelope = <M>(h: Html.H<M>) =>
  h.svg
    .attrs({ viewBox: "0 0 96 72", class: "h-[4.5rem] w-24", fill: "none", "stroke-width": "2", "stroke-linejoin": "round", "stroke-linecap": "round", "aria-hidden": "true" })
    .children(
      h.rect.attrs({ x: "22", y: "2", width: "52", height: "34", rx: "3", class: "stroke-orange-400/80" }),
      h.path.attrs({ d: "M30 12H66M30 19H58", class: "stroke-orange-400/80" }),
      h.path.attrs({ d: "M2 22H94V62a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z", class: "fill-card stroke-blue-400/80" }),
      h.path.attrs({ d: "M2 22L48 46L94 22", class: "stroke-blue-400/80" })
    )

export const MagicLink = Html.component({
  name: "MagicLinkBlock",
  model: Schema.Struct({
    email: Schema.String,
    error: Schema.NullOr(Schema.String),
    suggestion: Schema.NullOr(Schema.String),
    suggestionFor: Schema.NullOr(Schema.String),
    sent: Schema.Boolean,
    cooldown: Schema.Number,
    notice: Schema.NullOr(Schema.String),
    copyLeft: Schema.Number,
    copySeq: Schema.Number,
    done: Schema.NullOr(Schema.String),
    focusSeq: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    email: "",
    error: null,
    suggestion: null,
    suggestionFor: null,
    sent: false,
    cooldown: 0,
    notice: null,
    copyLeft: 0,
    copySeq: 0,
    done: null,
    focusSeq: 0
  }),
  update: {
    Edited: ($, { value }) => $.evolve({ email: value, error: null, suggestion: null, suggestionFor: null }),
    Submitted: ($) => {
      const problem = emailProblem($.model.email)
      if (problem !== null) return $.evolve({ error: problem, suggestion: null })
      const email = $.model.email.trim()
      const fix = suggestEmail(email)
      if (fix !== null && $.model.suggestionFor !== email) {
        return $.evolve({ suggestion: fix, suggestionFor: email, error: null })
      }
      return $.evolve({
        email,
        sent: true,
        cooldown: RESEND_SECONDS,
        notice: null,
        suggestion: null,
        error: null,
        focusSeq: (n) => n + 1
      })
    },
    AcceptedSuggestion: ($) =>
      $.model.suggestion === null
        ? $.model
        : $.evolve({ email: $.model.suggestion, suggestion: null, suggestionFor: null, error: null }),
    ResentLink: ($) =>
      $.model.cooldown > 0
        ? $.model
        : $.evolve({ cooldown: RESEND_SECONDS, notice: `We sent the link to ${$.model.email} again.` }),
    ChangedEmail: ($) => $.evolve({ sent: false, notice: null, cooldown: 0, copyLeft: 0, focusSeq: (n) => n + 1 }),
    CopiedSubject: ($) => $.evolve({ copyLeft: 2, copySeq: (n) => n + 1 }),
    Ticked: ($) => $.evolve({ cooldown: Math.max(0, $.model.cooldown - 1), copyLeft: Math.max(0, $.model.copyLeft - 1) }),
    UsedWorkAccount: ($) => $.evolve({ done: "your work account", focusSeq: (n) => n + 1 }),
    UsedSso: ($) => $.evolve({ done: "single sign-on", focusSeq: (n) => n + 1 }),
    Restarted: ($) =>
      $.evolve({ done: null, sent: false, email: "", error: null, suggestion: null, suggestionFor: null, notice: null, cooldown: 0, copyLeft: 0 })
  },
  view: (h, model) => {
    const title = (text: string, extra?: string) =>
      h.h2
        .class(cn("text-lg font-medium leading-7 tracking-tight outline-none", extra))
        .attr("id", "magic-link-title")
        .attr("data-step-title", "")
        .attr("tabindex", "-1")
        .children(text)
    const lede = (text: unknown, extra?: string) =>
      h.p.class(cn("mt-1 text-sm leading-5 text-muted-foreground", extra)).children(text as any)

    const method = (key: string, label: string, icon: typeof MailIcon, message: any) =>
      Button(h, { variant: "outline", className: "w-full font-semibold" })
        .key(key)
        .on("click", message)
        .children(Icon(h, icon, { className: "size-3.5" }), label)

    const legal = (label: string, id: string) =>
      h.a.attr("href", `#${id}`).class("underline decoration-muted-foreground/50 underline-offset-4 hover:text-foreground").children(label)

    const detail =
      model.suggestion === null
        ? undefined
        : h.span.children(
            "Did you mean ",
            h.button
              .attr("type", "button")
              .class("rounded-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
              .on("click", Message.AcceptedSuggestion())
              .children(model.suggestion),
            "? Press Enter again to keep what you typed."
          )

    const askForm = h.form
      .key("ask")
      .class("flex flex-col")
      .attr("novalidate", "")
      .on("submit", Message.Submitted(), { preventDefault: true })
      .children(
        LogoTile(h, "size-9"),
        title("Sign in without a password", "mt-3"),
        lede("We email you a link. Open it on this device and you are in."),
        h.div.class("mt-5 flex flex-col gap-2").children(
          method("work", "Continue with work account", Building2Icon, Message.UsedWorkAccount()),
          method("sso", "Continue with single sign-on", ShieldCheckIcon, Message.UsedSso())
        ),
        OrDivider(h, "or use your email", "mt-5"),
        AuthField(
          h,
          {
            id: "magic-link-email",
            label: "Work email",
            className: "mt-[1.4375rem]",
            ...(model.error === null ? {} : { error: model.error }),
            ...(detail === undefined ? {} : { detail })
          },
          Input(h, { className: "bg-background text-base" })
            .attrs({
              ...fieldProps("magic-link-email", model.error ?? undefined, detail !== undefined),
              type: "email",
              name: "email",
              autocomplete: "email",
              inputmode: "email",
              placeholder: "name@yourclinic.org"
            } as any)
            .value(model.email)
            .on("input", ({ value }: { readonly value: string }) => Message.Edited({ value }))
        ),
        Button(h, { className: "mt-[0.9375rem] w-full" })
          .attr("type", "submit")
          .children(Icon(h, MailIcon, { className: "size-3.5" }), "Email me a sign-in link"),
        h.p.class("mt-5 text-xs leading-6 text-muted-foreground").children(
          "By continuing you agree to the ",
          legal("terms of service", "terms-of-service"),
          " and the ",
          legal("privacy notice", "privacy-notice"),
          "."
        )
      )

    const resend =
      model.cooldown > 0
        ? h.span.key("wait").class("text-sm tabular-nums text-muted-foreground").children(`Resend in ${model.cooldown} s`)
        : Button(h, { variant: "link", className: "h-auto p-0 font-semibold" })
            .key("resend")
            .on("click", Message.ResentLink())
            .children("Resend link")

    const sentView = h.div
      .key("sent")
      .class("flex flex-col")
      .onMount(Timer({ on: model.cooldown > 0 || model.copyLeft > 0, ms: 1000 }))
      .children(
        h.div.class("flex justify-center pt-3").children(Envelope(h)),
        title("Check your inbox", "mt-6 text-center"),
        lede(
          h.span.children(
            "We sent a sign-in link to ",
            h.strong.class("font-medium text-foreground").children(model.email),
            ". It works once, for 15 minutes."
          ),
          "text-center"
        ),
        h.div.class("mt-5 flex flex-col gap-2").children(
          Button(h, { variant: "outline", element: h.a.attr("href", "mailto:"), className: "w-full font-semibold" }).children(
            Icon(h, MailOpenIcon, { className: "size-3.5" }),
            "Open your mail app"
          ),
          Button(h, { variant: "outline", className: "w-full font-semibold" })
            .on("click", Message.CopiedSubject())
            .onMount(CopyText({ seq: model.copySeq, text: SUBJECT }))
            .children(
              Icon(h, model.copyLeft > 0 ? CircleCheckIcon : Copy, { className: "size-3.5" }),
              model.copyLeft > 0 ? "Copied" : "Copy the subject"
            )
        ),
        model.notice === null
          ? ""
          : h.p.key("notice").class("mt-4 text-center text-xs text-green-400").attr("role", "status").children(model.notice),
        h.div.class("mt-10 flex items-center justify-between gap-3").children(
          Button(h, { variant: "link", className: "h-auto p-0 font-semibold" })
            .on("click", Message.ChangedEmail())
            .children("Use a different email"),
          resend
        )
      )

    const doneView = h.div
      .key("done")
      .class("flex flex-col items-center pt-6 text-center")
      .attr("role", "status")
      .children(
        h.span
          .class("flex size-11 items-center justify-center rounded-full bg-green-400/15 text-green-400")
          .attr("aria-hidden", "true")
          .children(Icon(h, CircleCheckIcon, { className: "size-5" })),
        title("You are signed in", "mt-4"),
        lede(`Signed in with ${model.done ?? ""}. Opening today's schedule at Harbour Street.`, "max-w-xs"),
        Button(h, { variant: "outline", className: "mt-6" }).on("click", Message.Restarted()).children("Start again")
      )

    return h.section
      .class("mx-auto min-h-[32.8rem] w-full max-w-[24rem] rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm")
      .attr("aria-labelledby", "magic-link-title")
      .onMount(FocusTitle({ seq: model.focusSeq }))
      .children(model.done !== null ? doneView : model.sent ? sentView : askForm)
  }
})
