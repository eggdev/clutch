import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { OtpInput } from "@/components/ui/ix-otp-input"
import { Tabs } from "@/components/ui/tabs"
import { Eye, EyeOff } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  ArrowRightIcon,
  AuthField,
  Building2Icon,
  CircleCheckIcon,
  emailProblem,
  fieldProps,
  FocusTitle,
  Icon,
  KeyRoundIcon,
  LogoTile,
  makeTimer,
  OrDivider,
  ShieldCheckIcon
} from "./_auth-ui"

// Sign in: an emailed code, a password or a passkey, in five layouts (email
// code, centred, split, immersive and sign up). There is no real auth: every
// method resolves on this page, with the same success and error states a real
// one has. The sample code is 204 816; a password that starts with "wrong"
// is refused.

const CODE = "204816"
const RESEND_SECONDS = 30

type LayoutId = "code" | "centred" | "split" | "immersive" | "signup"
const LAYOUTS: ReadonlyArray<{ readonly id: LayoutId; readonly label: string }> = [
  { id: "code", label: "Email code" },
  { id: "centred", label: "Centred" },
  { id: "split", label: "Split" },
  { id: "immersive", label: "Immersive" },
  { id: "signup", label: "Sign up" }
]

type TextField = "email" | "pwEmail" | "pw" | "suName" | "suClinic" | "suEmail" | "suPw"
type FlagField = "showPw" | "keep" | "suShow" | "suAccept"
type Flow = "code" | "password" | "signup"

const Message = UiSchema.TaggedEnum({
  ChoseLayout: { layout: Schema.String },
  Edited: { field: Schema.String, value: Schema.String },
  Flagged: { field: Schema.String, on: Schema.Boolean },
  ContinuedEmail: {},
  CodeEdited: { value: Schema.String },
  VerifiedCode: { value: Schema.NullOr(Schema.String) },
  ResentCode: {},
  ChangedEmail: {},
  Ticked: {},
  UsedPasskey: {},
  UsedWorkAccount: {},
  UsedSso: {},
  SubmittedPassword: {},
  ForgotPassword: {},
  SubmittedSignup: {},
  Restarted: { flow: Schema.String }
})

const without = (errors: Readonly<Record<string, string>>, ...keys: ReadonlyArray<string>) => {
  const next = { ...errors }
  for (const key of keys) delete next[key]
  return next
}

const Timer = makeTimer("LoginResendTimer", Message.Ticked())

const SCHEDULE: ReadonlyArray<{ readonly day: number; readonly top: number; readonly height: number; readonly hue: string }> = [
  { day: 0, top: 8, height: 47, hue: "bg-blue-400/80" },
  { day: 0, top: 85, height: 20, hue: "bg-orange-400/80" },
  { day: 0, top: 136, height: 46, hue: "bg-green-400/80" },
  { day: 1, top: 35, height: 71, hue: "bg-green-400/80" },
  { day: 1, top: 137, height: 20, hue: "bg-violet-400/80" },
  { day: 2, top: 8, height: 21, hue: "bg-pink-400/80" },
  { day: 2, top: 60, height: 45, hue: "bg-blue-400/80" },
  { day: 2, top: 137, height: 45, hue: "bg-orange-400/80" },
  { day: 3, top: 9, height: 71, hue: "bg-orange-400/80" },
  { day: 3, top: 111, height: 20, hue: "bg-blue-400/80" },
  { day: 4, top: 35, height: 45, hue: "bg-violet-400/80" },
  { day: 4, top: 111, height: 46, hue: "bg-green-400/80" }
]
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"]
const HOUR_LINES = [6, 32, 57, 83, 108, 134, 159, 185]

export const Login = Html.component({
  name: "LoginBlock",
  model: Schema.Struct({
    layout: Schema.String,
    email: Schema.String,
    step: Schema.Literals(["email", "code", "done"]),
    code: Schema.String,
    clearToken: Schema.Number,
    cooldown: Schema.Number,
    notice: Schema.NullOr(Schema.String),
    pwEmail: Schema.String,
    pw: Schema.String,
    showPw: Schema.Boolean,
    keep: Schema.Boolean,
    suName: Schema.String,
    suClinic: Schema.String,
    suEmail: Schema.String,
    suPw: Schema.String,
    suShow: Schema.Boolean,
    suAccept: Schema.Boolean,
    errors: Schema.Record(Schema.String, Schema.String),
    done: Schema.Record(Schema.String, Schema.String),
    focusSeq: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    layout: "code",
    email: "",
    step: "email" as const,
    code: "",
    clearToken: 0,
    cooldown: 0,
    notice: null,
    pwEmail: "",
    pw: "",
    showPw: false,
    keep: true,
    suName: "",
    suClinic: "",
    suEmail: "",
    suPw: "",
    suShow: false,
    suAccept: false,
    errors: {},
    done: {},
    focusSeq: 0
  }),
  update: {
    ChoseLayout: ($, { layout }) => $.evolve({ layout }),
    Edited: ($, { field, value }) =>
      $.evolve({ [field]: value, errors: without($.model.errors, field, ...(field === "email" ? ["code"] : [])) } as any),
    Flagged: ($, { field, on }) =>
      $.evolve({ [field]: on, errors: field === "suAccept" ? without($.model.errors, "suAccept") : $.model.errors } as any),
    ContinuedEmail: ($) => {
      const problem = emailProblem($.model.email)
      if (problem !== null) return $.evolve({ errors: { ...$.model.errors, email: problem } })
      return $.evolve({
        step: "code",
        code: "",
        cooldown: RESEND_SECONDS,
        notice: null,
        errors: without($.model.errors, "email", "code"),
        clearToken: (n) => n + 1,
        focusSeq: (n) => n + 1
      })
    },
    CodeEdited: ($, { value }) => $.evolve({ code: value, errors: without($.model.errors, "code") }),
    VerifiedCode: ($, { value }) => {
      const code = value ?? $.model.code
      if (code.length < 6) return $.evolve({ errors: { ...$.model.errors, code: "Enter all six digits." } })
      if (code !== CODE) {
        return $.evolve({
          errors: { ...$.model.errors, code: "That code does not match. Check the latest email and try again." }
        })
      }
      return $.evolve({
        step: "done",
        done: { ...$.model.done, code: "an emailed code" },
        errors: without($.model.errors, "code"),
        focusSeq: (n) => n + 1
      })
    },
    ResentCode: ($) =>
      $.model.cooldown > 0
        ? $.model
        : $.evolve({
            cooldown: RESEND_SECONDS,
            code: "",
            clearToken: (n) => n + 1,
            errors: without($.model.errors, "code"),
            notice: `We sent a new code to ${$.model.email.trim()}.`
          }),
    ChangedEmail: ($) => $.evolve({ step: "email", code: "", notice: null, cooldown: 0, errors: without($.model.errors, "code") }),
    Ticked: ($) => $.evolve({ cooldown: Math.max(0, $.model.cooldown - 1) }),
    UsedPasskey: ($) =>
      $.evolve({ step: "done", done: { ...$.model.done, code: "your passkey" }, errors: {}, focusSeq: (n) => n + 1 }),
    UsedWorkAccount: ($) =>
      $.evolve({ step: "done", done: { ...$.model.done, code: "your work account" }, errors: {}, focusSeq: (n) => n + 1 }),
    UsedSso: ($) => {
      const problem = emailProblem($.model.email)
      if (problem !== null) {
        return $.evolve({
          errors: { ...$.model.errors, email: "Enter your work email so we can find your single sign-on." }
        })
      }
      return $.evolve({
        step: "done",
        done: { ...$.model.done, code: "single sign-on" },
        errors: {},
        focusSeq: (n) => n + 1
      })
    },
    SubmittedPassword: ($) => {
      const email = emailProblem($.model.pwEmail)
      const errors: Record<string, string> = {}
      if (email !== null) errors.pwEmail = email
      if ($.model.pw === "") errors.pw = "Enter your password."
      else if ($.model.pw.length < 8) errors.pw = "Passwords here have at least 8 characters."
      else if (email === null && $.model.pw.toLowerCase().startsWith("wrong")) {
        errors.pw = "That email and password do not match."
      }
      if (Object.keys(errors).length > 0) return $.evolve({ errors: { ...$.model.errors, ...errors, notice: "" } })
      return $.evolve({
        done: { ...$.model.done, password: "your password" },
        errors: {},
        focusSeq: (n) => n + 1
      })
    },
    ForgotPassword: ($) => {
      const problem = emailProblem($.model.pwEmail)
      if (problem !== null) {
        return $.evolve({
          errors: { ...without($.model.errors, "notice"), pwEmail: "Enter your email first, then ask for a reset link." }
        })
      }
      return $.evolve({
        errors: { ...without($.model.errors, "pwEmail", "pw"), notice: `We sent a reset link to ${$.model.pwEmail.trim()}.` }
      })
    },
    SubmittedSignup: ($) => {
      const errors: Record<string, string> = {}
      if ($.model.suName.trim() === "") errors.suName = "Enter your name."
      const email = emailProblem($.model.suEmail)
      if (email !== null) errors.suEmail = email
      if ($.model.suPw.length < 8) errors.suPw = "Use at least 8 characters."
      if (!$.model.suAccept) errors.suAccept = "Accept the terms to create an account."
      if (Object.keys(errors).length > 0) return $.evolve({ errors: { ...$.model.errors, ...errors } })
      return $.evolve({ done: { ...$.model.done, signup: "sign up" }, errors: {}, focusSeq: (n) => n + 1 })
    },
    Restarted: ($, { flow }) => {
      const done = { ...$.model.done }
      delete done[flow]
      if (flow === "code") {
        return $.evolve({ done, step: "email", email: "", code: "", cooldown: 0, notice: null, errors: {} })
      }
      if (flow === "password") return $.evolve({ done, pwEmail: "", pw: "", showPw: false, errors: {} })
      return $.evolve({ done, suName: "", suClinic: "", suEmail: "", suPw: "", suShow: false, suAccept: false, errors: {} })
    }
  },
  view: (h, model) => {
    const err = (key: string) => model.errors[key]

    // ----- Pieces ------------------------------------------------------
    const title = (text: string, extra?: string, focusable = true) =>
      h.h2
        .class(cn("text-lg font-medium leading-7 tracking-tight outline-none", extra))
        .attr("data-step-title", focusable ? "" : undefined)
        .attr("tabindex", "-1")
        .children(text)

    const lede = (text: unknown, extra?: string) =>
      h.p.class(cn("mt-1 text-sm leading-5 text-muted-foreground", extra)).children(text as any)

    const textInput = (
      id: string,
      field: TextField,
      value: string,
      attrs: Readonly<Record<string, string>> = {}
    ) =>
      Input(h, { className: "bg-background text-base" })
        .attrs({ ...fieldProps(id, err(field)), ...attrs } as any)
        .value(value)
        .on("input", ({ value: next }: { readonly value: string }) => Message.Edited({ field, value: next }))

    const passwordInput = (id: string, field: "pw" | "suPw", value: string, shown: boolean, flag: FlagField, auto: string) =>
      h.div.class("flex gap-2").children(
        Input(h, { className: "min-w-0 flex-1 bg-background text-base" })
          .attrs({
            ...fieldProps(id, err(field), field === "suPw"),
            type: shown ? "text" : "password",
            autocomplete: auto,
            name: id
          } as any)
          .value(value)
          .on("input", ({ value: next }: { readonly value: string }) => Message.Edited({ field, value: next })),
        Button(h, { variant: "outline", size: "icon" })
          .key(`${id}-toggle`)
          .attr("aria-label", shown ? "Hide password" : "Show password")
          .attr("aria-pressed", shown ? "true" : "false")
          .on("click", Message.Flagged({ field: flag, on: !shown }))
          .children(Icon(h, shown ? EyeOff : Eye, { className: "size-4" }))
      )

    const methodButton = (key: string, label: string, icon: typeof KeyRoundIcon, message: any, quiet = false) =>
      Button(h, {
        variant: quiet ? "secondary" : "outline",
        className: cn("w-full font-semibold", quiet && "font-medium text-muted-foreground")
      })
        .key(key)
        .on("click", message)
        .children(Icon(h, icon, { className: "size-3.5" }), label)

    const restart = (flow: Flow) =>
      Button(h, { variant: "outline", className: "mt-6" }).on("click", Message.Restarted({ flow })).children("Start again")

    const doneView = (flow: Flow, heading: string, text: string) =>
      h.div
        .key(`done-${flow}`)
        .class("flex w-full flex-col items-center py-4 text-center")
        .attr("role", "status")
        .children(
          h.span
            .class("flex size-11 items-center justify-center rounded-full bg-green-400/15 text-green-400")
            .attr("aria-hidden", "true")
            .children(Icon(h, CircleCheckIcon, { className: "size-5" })),
          title(heading, "mt-4"),
          lede(text, "max-w-xs"),
          restart(flow)
        )

    // ----- The email-code flow (email code, split and immersive) -------
    const emailStep = (heading: string) =>
      h.form
        .key("code-email")
        .class("flex w-full flex-col")
        .attr("novalidate", "")
        .on("submit", Message.ContinuedEmail(), { preventDefault: true })
        .children(
          title(heading),
          lede("We send a six-digit code to your work email. No password to remember."),
          AuthField(
            h,
            { id: "login-email", label: "Work email", error: err("email"), className: "mt-5" },
            textInput("login-email", "email", model.email, {
              type: "email",
              name: "email",
              autocomplete: "email",
              inputmode: "email",
              placeholder: "name@yourclinic.org"
            })
          ),
          Button(h, { className: "mt-[0.9375rem] w-full" }).attr("type", "submit").children("Continue"),
          OrDivider(h, "or", "mt-5"),
          h.div.class("mt-5 flex flex-col gap-2").children(
            methodButton("passkey", "Sign in with a passkey", KeyRoundIcon, Message.UsedPasskey(), true),
            methodButton("work", "Continue with work account", Building2Icon, Message.UsedWorkAccount()),
            methodButton("sso", "Continue with single sign-on", ShieldCheckIcon, Message.UsedSso())
          )
        )

    const resend =
      model.cooldown > 0
        ? h.span.key("resend-wait").class("text-sm text-muted-foreground tabular-nums").attr("aria-live", "off").children(
            `Resend in ${model.cooldown} s`
          )
        : Button(h, { variant: "link", className: "h-auto p-0 font-semibold" })
            .key("resend-now")
            .on("click", Message.ResentCode())
            .children("Resend code")

    const codeStep = () =>
      h.form
        .key("code-code")
        .class("flex w-full flex-col")
        .on("submit", Message.VerifiedCode({ value: null }), { preventDefault: true })
        .onMount(Timer({ on: model.cooldown > 0, ms: 1000 }))
        .children(
          title("Check your email", undefined, false),
          lede(
            h.span.children(
              "We sent a code to ",
              h.strong.class("font-medium text-foreground").children(model.email.trim()),
              ". It works for 10 minutes."
            )
          ),
          h.div.class("mt-5").children(
            OtpInput(h, {
              key: "login-otp",
              label: "Six-digit code",
              autoFocus: true,
              fill: true,
              clearToken: model.clearToken,
              status: err("code") === undefined ? "idle" : "error",
              errorMessage: err("code") ?? "",
              onChange: (value) => Message.CodeEdited({ value }),
              onComplete: (value) => Message.VerifiedCode({ value })
            })
          ),
          model.notice === null
            ? ""
            : h.p.key("notice").class("mt-3 text-xs text-green-400").attr("role", "status").children(model.notice),
          Button(h, { className: "mt-4 w-full" })
            .attr("type", "submit")
            .children(Icon(h, ArrowRightIcon, { className: "size-4" }), "Verify and sign in"),
          h.p.class("mt-4 text-sm text-muted-foreground").children("Sample code for this demo: 204 816"),
          h.div.class("mt-5 flex items-center justify-between gap-3").children(
            Button(h, { variant: "link", className: "h-auto p-0 font-semibold" })
              .on("click", Message.ChangedEmail())
              .children("Use a different email"),
            resend
          )
        )

    const codeFlow = (heading: string) =>
      model.done.code !== undefined
        ? doneView(
            "code",
            "You are signed in",
            `Signed in with ${model.done.code}. Opening today's schedule at Harbour Street.`
          )
        : model.step === "code"
          ? codeStep()
          : emailStep(heading)

    // ----- Password (centred) ------------------------------------------
    const passwordFlow = () =>
      model.done.password !== undefined
        ? doneView(
            "password",
            "You are signed in",
            "Signed in with your password. Opening today's schedule at Harbour Street."
          )
        : h.form
            .key("password-form")
            .class("flex w-full flex-col")
            .attr("novalidate", "")
            .on("submit", Message.SubmittedPassword(), { preventDefault: true })
            .children(
              h.div.class("flex flex-col items-center text-center").children(
                LogoTile(h, "size-9"),
                title("Welcome back", "mt-6"),
                lede("Sign in to manage bookings for your clinic.")
              ),
              AuthField(
                h,
                { id: "login-pw-email", label: "Email", error: err("pwEmail"), className: "mt-5" },
                textInput("login-pw-email", "pwEmail", model.pwEmail, {
                  type: "email",
                  name: "email",
                  autocomplete: "username",
                  inputmode: "email",
                  placeholder: "name@yourclinic.org"
                })
              ),
              AuthField(
                h,
                { id: "login-pw", label: "Password", error: err("pw"), className: "mt-3.5" },
                passwordInput("login-pw", "pw", model.pw, model.showPw, "showPw", "current-password")
              ),
              h.div.class("mt-2 flex items-center justify-between gap-3").children(
                h.div.class("flex items-center gap-2").children(
                  Checkbox(h, {
                    key: "login-keep",
                    id: "login-keep",
                    checked: model.keep,
                    onCheckedChange: (on) => Message.Flagged({ field: "keep", on })
                  }),
                  h.label.attr("for", "login-keep").class("cursor-pointer text-sm").children("Keep me signed in")
                ),
                Button(h, { variant: "link", className: "h-auto p-0 font-semibold" })
                  .on("click", Message.ForgotPassword())
                  .children("Forgot password?")
              ),
              err("notice") === undefined || err("notice") === ""
                ? ""
                : h.p.key("pw-notice").class("mt-3 text-xs text-green-400").attr("role", "status").children(err("notice")!),
              Button(h, { className: "mt-3 w-full" }).attr("type", "submit").children("Sign in"),
              h.p.class("mt-3 text-center text-xs text-muted-foreground").children(
                "Demo: a password that starts with \"wrong\" is refused."
              )
            )

    // ----- Sign up ------------------------------------------------------
    const signupFlow = () =>
      model.done.signup !== undefined
        ? doneView(
            "signup",
            "Your account is ready",
            `Welcome to Fernhill${model.suName.trim() === "" ? "" : `, ${model.suName.trim()}`}. We sent a confirmation to ${model.suEmail.trim()}.`
          )
        : h.form
            .key("signup-form")
            .class("flex w-full flex-col")
            .attr("novalidate", "")
            .on("submit", Message.SubmittedSignup(), { preventDefault: true })
            .children(
              title("Create your Fernhill account"),
              lede("Free for 14 days. Bring your rooms and your team later."),
              h.div.class("mt-5 grid grid-cols-2 gap-x-3").children(
                AuthField(
                  h,
                  { id: "login-su-name", label: "Your name", error: err("suName") },
                  textInput("login-su-name", "suName", model.suName, { type: "text", name: "name", autocomplete: "name" })
                ),
                AuthField(
                  h,
                  { id: "login-su-clinic", label: "Clinic name", note: "(optional)" },
                  textInput("login-su-clinic", "suClinic", model.suClinic, {
                    type: "text",
                    name: "organization",
                    autocomplete: "organization"
                  })
                )
              ),
              AuthField(
                h,
                { id: "login-su-email", label: "Work email", error: err("suEmail"), className: "mt-3.5" },
                textInput("login-su-email", "suEmail", model.suEmail, {
                  type: "email",
                  name: "email",
                  autocomplete: "email",
                  inputmode: "email",
                  placeholder: "name@yourclinic.org"
                })
              ),
              AuthField(
                h,
                {
                  id: "login-su-pw",
                  label: "Password",
                  error: err("suPw"),
                  hint: "At least 8 characters. Mix in capitals, digits or symbols.",
                  className: "mt-3.5"
                },
                passwordInput("login-su-pw", "suPw", model.suPw, model.suShow, "suShow", "new-password")
              ),
              h.div.class("mt-2 flex items-start gap-2.5").children(
                Checkbox(h, {
                  key: "login-su-accept",
                  id: "login-su-accept",
                  checked: model.suAccept,
                  attrs: {
                    ...(err("suAccept") === undefined ? {} : { "aria-invalid": "true" }),
                    "aria-describedby": "login-su-accept-message"
                  },
                  className: "mt-0.5",
                  onCheckedChange: (on) => Message.Flagged({ field: "suAccept", on })
                }),
                h.label
                  .attr("for", "login-su-accept")
                  .class("cursor-pointer text-sm leading-5")
                  .children("I accept the terms of service and the data processing agreement.")
              ),
              h.p
                .class("min-h-5 pt-1.5 text-xs leading-4 text-destructive")
                .attr("id", "login-su-accept-message")
                .attr("role", err("suAccept") === undefined ? undefined : "alert")
                .children(err("suAccept") ?? ""),
              Button(h, { className: "mt-2 w-full" }).attr("type", "submit").children("Create account")
            )

    // ----- Layouts --------------------------------------------------------
    const column = (width: string, content: unknown, pad = "px-6 pb-7 pt-8") =>
      h.div.class(cn("flex justify-center", pad)).children(h.div.class(cn("w-full", width)).children(content as any))

    const calendarArt = h.div.class("relative mx-auto w-[20rem] max-w-full").attr("aria-hidden", "true").children(
      h.div.class("grid grid-cols-5 gap-x-2 pb-2 text-[10px] text-muted-foreground").children(
        DAYS.map((d) => h.span.key(d).children(d))
      ),
      h.div.class("relative h-[11.75rem]").children(
        HOUR_LINES.map((top) => h.div.key(`line-${top}`).class("absolute inset-x-0 h-px bg-border/70").style({ top: `${top}px` })),
        h.div.class("absolute inset-0 grid grid-cols-5 gap-x-2").children(
          DAYS.map((d, day) =>
            h.div.key(`day-${d}`).class("relative").children(
              SCHEDULE.filter((s) => s.day === day).map((s) =>
                h.div
                  .key(`block-${day}-${s.top}`)
                  .class(cn("absolute inset-x-0 rounded-lg", s.hue))
                  .style({ top: `${s.top}px`, height: `${s.height}px` })
              )
            )
          )
        )
      )
    )

    const splitBody = h.div.class("grid min-h-[29.7rem] @3xl:grid-cols-2").children(
      h.div.class("hidden flex-col justify-between p-6 @3xl:flex").children(
        h.div.class("flex items-center gap-2 text-sm font-semibold").children(LogoTile(h, "size-7 rounded-lg"), "Fernhill"),
        calendarArt,
        h.figure.class("flex flex-col gap-2").children(
          h.blockquote.class("text-sm leading-5").children(
            "Our front desk stopped juggling three diaries. Patients book the room and the physio in one go."
          ),
          h.figcaption.class("text-xs text-muted-foreground").children("Practice manager, Mill Lane Physio")
        )
      ),
      h.div.class("flex items-center justify-center px-6 py-8").children(
        h.div.class("w-full max-w-[20.75rem]").children(codeFlow("Sign in to your clinic"))
      )
    )

    const art = h.svg
      .attrs({
        viewBox: "0 0 1008 580",
        preserveAspectRatio: "xMidYMid slice",
        class: "absolute inset-0 size-full",
        "aria-hidden": "true"
      })
      .children(
        h.circle.attrs({ cx: "70", cy: "110", r: "270", class: "fill-blue-400/45" }),
        h.circle.attrs({ cx: "960", cy: "60", r: "250", class: "fill-indigo-400/45" }),
        h.path.attrs({
          d: "M0 400 C 180 320 330 330 520 390 S 860 450 1008 340 L1008 580 L0 580 Z",
          class: "fill-green-400/40"
        }),
        h.path.attrs({
          d: "M0 470 C 200 440 360 500 560 480 S 860 400 1008 430 L1008 580 L0 580 Z",
          class: "fill-rose-200/75"
        }),
        h.path.attrs({
          d: "M470 580 C 495 540 500 500 520 470 M560 580 C 560 540 575 510 585 470",
          class: "fill-none stroke-green-400",
          "stroke-width": "4",
          "stroke-linecap": "round"
        })
      )

    const immersiveBody = h.div
      .class("relative flex min-h-[36rem] items-center justify-center overflow-hidden bg-slate-800 p-6")
      .children(
        art,
        h.div.class("relative w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-2xl").children(
          codeFlow("Sign in to Fernhill")
        )
      )

    const body = (layout: string) => {
      switch (layout) {
        case "centred":
          return column("max-w-[23.5rem]", passwordFlow(), "px-6 pb-7 pt-6")
        case "split":
          return splitBody
        case "immersive":
          return immersiveBody
        case "signup":
          return column("max-w-[25rem]", signupFlow(), "px-6 pb-7 pt-8")
        default:
          return column("max-w-[21rem]", codeFlow("Sign in to Fernhill"))
      }
    }

    return h.section
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "login-title")
      .onMount(FocusTitle({ seq: model.focusSeq }))
      .children(
        Tabs(h, {
          key: "login-layouts",
          value: model.layout,
          onValueChange: (layout) => Message.ChoseLayout({ layout }),
          tabs: LAYOUTS.map((l) => l.id),
          view: (t) =>
            t.root().children(
              h.header
                .class("flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border px-5 py-6")
                .children(
                  h.h1.attr("id", "login-title").class("text-base font-medium leading-6").children("Sign in"),
                  t
                    .list({ className: "h-auto flex-wrap gap-1 bg-transparent p-0" })
                    .attr("aria-label", "Layouts")
                    .children(
                      LAYOUTS.map((l) =>
                        t.trigger(l.id, {
                          className:
                            "h-9 rounded-full px-4 py-0 text-muted-foreground data-[state=active]:text-foreground [&>div]:rounded-full [&>div]:shadow-none"
                        }).children(l.label)
                      )
                    )
                ),
              LAYOUTS.map((l) => t.content(l.id, { className: "mt-0 outline-none" })?.children(body(l.id)) ?? "")
            )
        })
      )
  }
})
