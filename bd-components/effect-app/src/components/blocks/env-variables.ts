// Environment variables: set each key per environment, import a .env file,
// and compare environments. The import reads a real file (or pasted text) and
// parses it as dotenv does: KEY=VALUE, `export` prefixes, comments, quotes.
// The comparison fingerprints each value with a real SHA-256, so two
// environments that hold the same secret show the same six characters.
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlFiles } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Check, Eye, EyeOff, Icon, Pencil, Plus, Search, Upload } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheckIcon, LockIcon, TriangleAlertIcon } from "./_account"
import { CopyButton, FocusOnMount, Segmented, ago, relativeTime, sha256Hex, toneText } from "./_devtools"

// ----- The .env parser -------------------------------------------------------------

export interface EnvEntry {
  readonly key: string
  readonly value: string
  /** 1-based line the entry starts on. */
  readonly line: number
  /** `null` when the entry can be imported. */
  readonly problem: "name" | "syntax" | "duplicate" | null
}

const NAME = /^[A-Z_][A-Z0-9_]*$/

const unescapeDouble = (text: string): string =>
  text.replace(/\\(.)/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : c === "r" ? "\r" : c))

/**
 * Parses dotenv text. Blank lines and `#` comments are skipped, `export ` is
 * dropped, double-quoted values may span lines and use `\n` `\"` escapes,
 * single-quoted values are literal, and an unquoted value ends at ` #`.
 */
export const parseEnv = (text: string): ReadonlyArray<EnvEntry> => {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/)
  const out: Array<EnvEntry> = []
  const seen = new Set<string>()
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!
    const trimmed = raw.trim()
    if (trimmed === "" || trimmed.startsWith("#")) continue
    const body = trimmed.replace(/^export\s+/, "")
    const eq = body.indexOf("=")
    const start = i + 1
    if (eq < 0) {
      out.push({ key: body, value: "", line: start, problem: "syntax" })
      continue
    }
    const key = body.slice(0, eq).trim()
    let rest = body.slice(eq + 1).trimStart()
    let value: string
    if (rest.startsWith('"')) {
      // A double-quoted value runs to its closing quote, over as many lines as it takes.
      let acc = rest.slice(1)
      let close = -1
      for (;;) {
        close = -1
        for (let c = 0; c < acc.length; c++) {
          if (acc[c] === "\\") c++
          else if (acc[c] === '"') {
            close = c
            break
          }
        }
        if (close >= 0 || i + 1 >= lines.length) break
        i++
        acc += `\n${lines[i]!}`
      }
      value = unescapeDouble(close >= 0 ? acc.slice(0, close) : acc)
    } else if (rest.startsWith("'")) {
      const close = rest.indexOf("'", 1)
      value = close >= 0 ? rest.slice(1, close) : rest.slice(1)
    } else {
      rest = rest.replace(/\s+#.*$/, "")
      value = rest.trim()
    }
    let problem: EnvEntry["problem"] = null
    if (!NAME.test(key)) problem = "name"
    else if (seen.has(key)) problem = "duplicate"
    if (problem === null) seen.add(key)
    out.push({ key, value, line: start, problem })
  }
  return out
}

// ----- Data ---------------------------------------------------------------------------

const ENVS = [
  { id: "dev", label: "Development", short: "Dev" },
  { id: "prev", label: "Preview", short: "Prev" },
  { id: "prod", label: "Production", short: "Prod" }
] as const
type EnvId = (typeof ENVS)[number]["id"]

const Variable = Schema.Struct({
  key: Schema.String,
  sensitive: Schema.Boolean,
  owner: Schema.String,
  updated: Schema.Number,
  /** The value in each environment it is set in; an environment missing from the record is not set. */
  values: Schema.Record(Schema.String, Schema.String)
})
type Variable = typeof Variable.Type

const initialVars: ReadonlyArray<Variable> = [
  { key: "DATABASE_URL", sensitive: true, owner: "Priya Natarajan", updated: ago({ days: 3 }), values: { dev: "postgres://dev:dev@db.dev.fernhill.test/booking", prev: "postgres://app:7xk2@db.preview.fernhill.test/booking", prod: "postgres://app:q81m@db.fernhill.test/booking" } },
  { key: "BOOKING_PAGE_URL", sensitive: false, owner: "Tom Okafor", updated: ago({ days: 14 }), values: { dev: "https://book.dev.fernhill.test", prev: "https://book.preview.fernhill.test", prod: "https://book.fernhill.test" } },
  { key: "REMINDER_HOURS_BEFORE", sensitive: false, owner: "Ana Ruiz", updated: ago({ days: 33 }), values: { dev: "24", prev: "24", prod: "24" } },
  { key: "SMS_SENDER_KEY", sensitive: true, owner: "Priya Natarajan", updated: ago({ days: 5 }), values: { prev: "sk_test_91f3ac20", prod: "sk_live_5be07d44" } },
  { key: "SLOT_LENGTH_MINUTES", sensitive: false, owner: "Tom Okafor", updated: ago({ days: 1 }), values: { dev: "20", prev: "30", prod: "30" } },
  { key: "FEATURE_WAITLIST", sensitive: false, owner: "Ana Ruiz", updated: ago({ hours: 4 }), values: { dev: "true", prev: "true" } }
]

const firstValue = (v: Variable): string => ENVS.map((e) => v.values[e.id]).find((x) => x !== undefined) ?? ""
const setIn = (v: Variable): ReadonlyArray<EnvId> => ENVS.filter((e) => v.values[e.id] !== undefined).map((e) => e.id)
const differs = (v: Variable): boolean => {
  const present = ENVS.map((e) => v.values[e.id])
  return new Set(present).size > 1
}
const allValues = (vars: ReadonlyArray<Variable>): ReadonlyArray<string> => [
  ...new Set(vars.flatMap((v) => ENVS.map((e) => v.values[e.id]).filter((x): x is string => x !== undefined)))
]

const Message = UiSchema.TaggedEnum({
  Searched: { value: Schema.String },
  PickedTab: { value: Schema.String },
  Fingerprinted: { prints: Schema.Record(Schema.String, Schema.String) },
  Revealed: { key: Schema.String },
  ToggledEnv: { key: Schema.String, env: Schema.String, on: Schema.Boolean },
  OpenedEdit: { key: Schema.String },
  TypedEdit: { value: Schema.String },
  ClosedEdit: {},
  SavedEdit: {},
  ToggledCompare: { key: Schema.String },
  OpenedAdd: {},
  ClosedAdd: {},
  TypedAddKey: { value: Schema.String },
  TypedAddValue: { value: Schema.String },
  SetAddSensitive: { on: Schema.Boolean },
  SetAddEnv: { env: Schema.String, on: Schema.Boolean },
  SubmittedAdd: {},
  OpenedImport: {},
  ClosedImport: {},
  TypedImport: { value: Schema.String },
  PickedImportEnv: { value: Schema.String },
  ChoseFiles: { files: Schema.Array(Schema.instanceOf(File)) },
  FileRead: { name: Schema.String, text: Schema.String },
  FileFailed: { name: Schema.String },
  Imported: {}
})

/** The first six hex characters of each value's SHA-256. */
const Fingerprint = Command.make("EnvFingerprint", { args: { values: Schema.Array(Schema.String) } }, ({ values }) =>
  Effect.forEach(values, (value) => sha256Hex(value).pipe(Effect.map((hex) => [value, hex.slice(0, 6)] as const))).pipe(
    Effect.match({
      onSuccess: (pairs) => Message.Fingerprinted({ prints: Object.fromEntries(pairs) }),
      onFailure: () => Message.Fingerprinted({ prints: {} })
    })
  )
)

const ReadEnvFile = Command.make("EnvReadFile", { args: { file: Schema.instanceOf(File) }, mode: "switch" }, ({ file }) =>
  HtmlFiles.readAsText(file.slice(0, 256 * 1024)).pipe(
    Effect.match({
      onSuccess: (text) => Message.FileRead({ name: file.name, text }),
      onFailure: () => Message.FileFailed({ name: file.name })
    })
  )
)

const fingerprintMissing = (vars: ReadonlyArray<Variable>, prints: Readonly<Record<string, string>>) => {
  const need = allValues(vars).filter((v) => prints[v] === undefined)
  return need.length === 0 ? undefined : Fingerprint.make({ values: need })
}

const SAMPLE_ENV = `# Copied from the clinic's old server
CHECKIN_KIOSK_PIN_LENGTH=4
export MAX_BOOKINGS_PER_DAY="40"
max-waitlist=12
MAX_BOOKINGS_PER_DAY=45   # a second copy
SLOT_LENGTH_MINUTES='30'
`

const problemNote = (e: EnvEntry, exists: boolean): string =>
  e.problem === "name"
    ? "Not a valid name. Use capitals, digits and underscores."
    : e.problem === "syntax"
    ? "No = sign on this line."
    : e.problem === "duplicate"
    ? "Appears twice. The first one is kept."
    : exists
    ? "Already set. The new value replaces it."
    : ""

const checkboxGreen =
  "size-4 rounded-[0.3125rem] border-muted-foreground/50 data-[state=checked]:border-transparent data-[state=checked]:bg-green-400 data-[state=checked]:text-background data-[state=checked]:shadow-none"

export const EnvVariables = Html.component({
  name: "EnvVariablesBlock",
  model: Schema.Struct({
    vars: Schema.Array(Variable),
    prints: Schema.Record(Schema.String, Schema.String),
    tab: Schema.String,
    query: Schema.String,
    revealed: Schema.Array(Schema.String),
    editing: Schema.String,
    editValue: Schema.String,
    compareOpen: Schema.String,
    adding: Schema.Boolean,
    addKey: Schema.String,
    addValue: Schema.String,
    addSensitive: Schema.Boolean,
    addEnvs: Schema.Array(Schema.String),
    addError: Schema.String,
    importing: Schema.Boolean,
    importText: Schema.String,
    importEnv: Schema.String,
    importNote: Schema.String,
    notice: Schema.String
  }),
  message: Message
}).make({
  init: ($) =>
    $.set({
      vars: initialVars,
      prints: {},
      tab: "variables",
      query: "",
      revealed: [],
      editing: "",
      editValue: "",
      compareOpen: "",
      adding: false,
      addKey: "",
      addValue: "",
      addSensitive: false,
      addEnvs: ["dev", "prev", "prod"],
      addError: "",
      importing: false,
      importText: "",
      importEnv: "dev",
      importNote: "",
      notice: ""
    }).run(fingerprintMissing(initialVars, {})!),
  update: {
    Searched: ($, { value }) => $.evolve({ query: value }),
    PickedTab: ($, { value }) => $.evolve({ tab: value }),
    Fingerprinted: ($, { prints }) => $.evolve({ prints: { ...$.model.prints, ...prints } }),
    Revealed: ($, { key }) =>
      $.evolve({ revealed: $.model.revealed.includes(key) ? $.model.revealed.filter((k) => k !== key) : [...$.model.revealed, key] }),
    ToggledEnv: ($, { key, env, on }) => {
      const vars = $.model.vars.map((v) => {
        if (v.key !== key) return v
        const values = { ...v.values }
        if (on) values[env] = firstValue(v)
        else delete values[env]
        return { ...v, values, updated: ago({}) }
      })
      const next = $.evolve({ vars, notice: `${key} ${on ? "is now set in" : "was removed from"} ${ENVS.find((e) => e.id === env)?.label ?? env}.` })
      const fp = fingerprintMissing(vars, $.model.prints)
      return fp === undefined ? next : next.run(fp)
    },
    OpenedEdit: ($, { key }) => $.evolve({ editing: key, editValue: "" }),
    TypedEdit: ($, { value }) => $.evolve({ editValue: value }),
    ClosedEdit: ($) => $.evolve({ editing: "", editValue: "" }),
    SavedEdit: ($) => {
      const key = $.model.editing
      const v = $.model.vars.find((x) => x.key === key)
      if (v === undefined || (v.sensitive && $.model.editValue === "")) return $.model
      const vars = $.model.vars.map((x) =>
        x.key === key ? { ...x, values: Object.fromEntries(setIn(x).map((e) => [e, $.model.editValue])), updated: ago({}) } : x
      )
      const next = $.evolve({ vars, editing: "", editValue: "", notice: `${key} saved in every environment it is set in.` })
      const fp = fingerprintMissing(vars, $.model.prints)
      return fp === undefined ? next : next.run(fp)
    },
    ToggledCompare: ($, { key }) => $.evolve({ compareOpen: $.model.compareOpen === key ? "" : key }),
    OpenedAdd: ($) => $.evolve({ adding: true, importing: false, addError: "" }),
    ClosedAdd: ($) => $.evolve({ adding: false, addKey: "", addValue: "", addSensitive: false, addEnvs: ["dev", "prev", "prod"], addError: "" }),
    TypedAddKey: ($, { value }) => $.evolve({ addKey: value.toUpperCase().replace(/\s+/g, "_"), addError: "" }),
    TypedAddValue: ($, { value }) => $.evolve({ addValue: value, addError: "" }),
    SetAddSensitive: ($, { on }) => $.evolve({ addSensitive: on }),
    SetAddEnv: ($, { env, on }) =>
      $.evolve({ addEnvs: on ? [...$.model.addEnvs.filter((e) => e !== env), env] : $.model.addEnvs.filter((e) => e !== env), addError: "" }),
    SubmittedAdd: ($) => {
      const key = $.model.addKey.trim()
      if (!NAME.test(key)) return $.evolve({ addError: "Use capitals, digits and underscores, such as CLINIC_TIMEZONE." })
      if ($.model.vars.some((v) => v.key === key)) return $.evolve({ addError: `${key} already exists. Edit it from the list.` })
      if ($.model.addEnvs.length === 0) return $.evolve({ addError: "Pick at least one environment." })
      const variable: Variable = {
        key,
        sensitive: $.model.addSensitive,
        owner: "Priya Natarajan",
        updated: ago({}),
        values: Object.fromEntries($.model.addEnvs.map((e) => [e, $.model.addValue]))
      }
      const vars = [...$.model.vars, variable]
      const next = $.evolve({
        vars,
        adding: false,
        addKey: "",
        addValue: "",
        addSensitive: false,
        addEnvs: ["dev", "prev", "prod"],
        addError: "",
        notice: `${key} added.`
      })
      const fp = fingerprintMissing(vars, $.model.prints)
      return fp === undefined ? next : next.run(fp)
    },
    OpenedImport: ($) => $.evolve({ importing: true, adding: false, importText: $.model.importText, importNote: "" }),
    ClosedImport: ($) => $.evolve({ importing: false, importText: "", importNote: "" }),
    TypedImport: ($, { value }) => $.evolve({ importText: value, importNote: "" }),
    PickedImportEnv: ($, { value }) => $.evolve({ importEnv: value }),
    ChoseFiles: ($, { files }) => {
      const file = files[0]
      return file === undefined ? $.model : $.evolve({ importNote: `Reading ${file.name}…` }).run(ReadEnvFile.make({ file }))
    },
    FileRead: ($, { name, text }) => $.evolve({ importText: text, importNote: `Loaded ${name}.` }),
    FileFailed: ($, { name }) => $.evolve({ importNote: `Could not read ${name}.` }),
    Imported: ($) => {
      const env = $.model.importEnv
      const entries = parseEnv($.model.importText).filter((e) => e.problem === null)
      if (entries.length === 0) return $.model
      let vars = [...$.model.vars]
      for (const e of entries) {
        const at = vars.findIndex((v) => v.key === e.key)
        if (at >= 0) vars[at] = { ...vars[at]!, values: { ...vars[at]!.values, [env]: e.value }, updated: ago({}) }
        else vars = [...vars, { key: e.key, sensitive: false, owner: "Priya Natarajan", updated: ago({}), values: { [env]: e.value } }]
      }
      const label = ENVS.find((x) => x.id === env)?.label ?? env
      const next = $.evolve({
        vars,
        importing: false,
        importText: "",
        importNote: "",
        notice: `Imported ${entries.length} ${entries.length === 1 ? "key" : "keys"} into ${label}.`
      })
      const fp = fingerprintMissing(vars, $.model.prints)
      return fp === undefined ? next : next.run(fp)
    }
  },
  view: (h, model) => {
    const q = model.query.trim().toLowerCase()
    const shown = model.vars.filter((v) => q === "" || v.key.toLowerCase().includes(q))
    const label = "text-sm font-medium text-foreground"

    const envBox = (v: Variable, e: (typeof ENVS)[number]) => {
      const on = v.values[e.id] !== undefined
      const id = `env-vars-${v.key}-${e.id}`
      return h.label.key(id).attr("for", id).attr("class", "flex cursor-pointer items-center gap-2 text-xs").children(
        Checkbox(h, {
          key: id,
          id,
          checked: on,
          className: checkboxGreen,
          attrs: { "aria-label": `${v.key} in ${e.label}` },
          onCheckedChange: (next) => Message.ToggledEnv({ key: v.key, env: e.id, on: next })
        }),
        h.span.attr("class", cn("font-medium", on ? "text-foreground" : "text-muted-foreground")).children(e.short)
      )
    }

    const iconButton = (name: string, icon: typeof Pencil, msg: ReturnType<typeof Message.Revealed> | ReturnType<typeof Message.OpenedEdit>, pressed?: boolean) =>
      Button(h, { variant: "ghost", size: "icon-sm", className: "text-foreground" })
        .attr("aria-label", name)
        .attr("aria-pressed", pressed === undefined ? undefined : pressed ? "true" : "false")
        .on("click", msg)
        .children(Icon(h, icon, { size: 14 }))

    const variableRow = (v: Variable) => {
      const shownValue = model.revealed.includes(v.key)
      const editing = model.editing === v.key
      return h.li.key(v.key).attr("class", "px-5").children(
        h.div.attr("class", "grid grid-cols-[17.5rem_1fr_auto_auto] items-center gap-x-3 py-3.5").children(
          h.div.attr("class", "flex min-w-0 flex-col").children(
            h.span.attr("class", "flex items-center gap-2 font-mono text-sm font-medium text-foreground").children(
              v.key,
              v.sensitive
                ? [
                  Icon(h, LockIcon, { size: 12, className: toneText.warning }),
                  h.span.attr("class", "sr-only").children(", sensitive, write-only")
                ]
                : ""
            ),
            h.span.attr("class", "text-xs text-muted-foreground").children(`${v.owner}, ${relativeTime(v.updated)}`)
          ),
          v.sensitive
            ? h.span.attr("class", "font-mono text-xs text-muted-foreground").children("Write-only value")
            : h.span
              .attr("class", "min-w-0 truncate font-mono text-xs text-muted-foreground")
              .children(
                shownValue ? [firstValue(v), differs(v) ? h.span.attr("class", "font-sans text-muted-foreground/70").children("  (differs by environment, see Compare)") : ""] : "••••••••••••"
              ),
          h.div.attr("class", "flex w-24 items-center justify-end gap-0.5").children(
            v.sensitive
              ? ""
              : [
                iconButton(`${shownValue ? "Hide" : "Reveal"} ${v.key}`, shownValue ? EyeOff : Eye, Message.Revealed({ key: v.key }), shownValue),
                CopyButton(h, { key: `env-copy-${v.key}`, value: firstValue(v), label: `Copy ${v.key}`, className: "size-8 text-foreground" })
              ],
            iconButton(`Edit ${v.key}`, Pencil, Message.OpenedEdit({ key: v.key }))
          ),
          h.div.attr("class", "flex items-center gap-4").children(ENVS.map((e) => envBox(v, e)))
        ),
        editing
          ? h.form
            .attr("class", "flex items-end gap-3 pb-3")
            .attr("aria-label", `Edit ${v.key}`)
            .on("submit", () => Message.SavedEdit())
            .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.ClosedEdit() : undefined))
            .children(
              h.div.attr("class", "flex min-w-0 flex-1 flex-col gap-1.5").children(
                h.label.attr("for", "env-vars-edit").attr("class", "text-xs text-muted-foreground").children(
                  v.sensitive ? "New value, saved write-only in every environment it is set in" : "Value in every environment it is set in"
                ),
                Input(h, { className: "h-10 font-mono text-base" })
                  .attr("id", "env-vars-edit")
                  .attr("autocomplete", "off")
                  .attr("placeholder", v.sensitive ? "Enter a new value" : "")
                  .value(model.editValue === "" && !v.sensitive ? firstValue(v) : model.editValue)
                  .on("input", ({ value }: { readonly value: string }) => Message.TypedEdit({ value }))
                  .onMount(FocusOnMount({}))
              ),
              Button(h, { variant: "ghost", className: "h-10 font-semibold text-foreground" }).on("click", Message.ClosedEdit()).children("Cancel"),
              Button(h, { className: "h-10 px-5 font-semibold", disabled: v.sensitive && model.editValue === "" }).attr("type", "submit").children("Save")
            )
          : ""
      )
    }

    const prints = (v: Variable) => {
      const order: Array<string> = []
      for (const e of ENVS) {
        const value = v.values[e.id]
        if (value !== undefined && !order.includes(value)) order.push(value)
      }
      return order
    }
    const chipTones = [
      "border-blue-400 text-blue-300",
      "border-green-400 text-green-300",
      "border-orange-400 text-orange-300"
    ] as const

    const diffBlock = (v: Variable) => {
      if (v.sensitive) {
        return h.p.attr("class", "pb-3 text-xs text-muted-foreground").children("Write-only values are compared by fingerprint only. Edit the key to make them match.")
      }
      const pairs = [
        [ENVS[0], ENVS[1]],
        [ENVS[1], ENVS[2]]
      ] as const
      return h.div.attr("class", "flex flex-col gap-3 pb-3 sm:flex-row").children(
        pairs.map(([a, b]) => {
          const av = v.values[a.id]
          const bv = v.values[b.id]
          return h.div
            .key(`${a.id}-${b.id}`)
            .attr("class", "min-w-0 flex-1 overflow-hidden rounded-lg border border-border bg-background font-mono text-xs")
            .children(
              h.div.attr("class", "border-b border-border px-3 py-1.5 font-sans text-muted-foreground").children(`${a.label} to ${b.label}`),
              av === bv
                ? h.div.attr("class", "px-3 py-2 font-sans text-muted-foreground").children(av === undefined ? "Not set in either." : "No change.")
                : [
                  h.div.key("old").attr("class", "flex gap-2 bg-destructive/25 px-3 py-1.5 text-foreground").children(
                    h.span.attr("aria-hidden", "true").children("-"),
                    h.span.attr("class", "min-w-0 break-all").children(av ?? "(not set)")
                  ),
                  h.div.key("new").attr("class", "flex gap-2 bg-success/25 px-3 py-1.5 text-foreground").children(
                    h.span.attr("aria-hidden", "true").children("+"),
                    h.span.attr("class", "min-w-0 break-all").children(bv ?? "(not set)")
                  )
                ]
            )
        })
      )
    }

    const compare = h.div.attr("class", "px-5 pb-3").children(
      h.div.attr("class", "grid grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr] items-center gap-x-3 border-b border-border py-3 text-sm font-medium text-muted-foreground").attr("aria-hidden", "true").children(
        h.span.children("Key"),
        ENVS.map((e) => h.span.key(e.id).children(e.label))
      ),
      h.ul.attr("aria-label", "Value fingerprints by environment").children(
        shown.map((v) => {
          const order = prints(v)
          const diff = differs(v)
          const open = model.compareOpen === v.key
          const row = h.div.attr("class", "grid grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr] items-center gap-x-3 py-2.5").children(
            h.span.attr("class", "flex items-center gap-2 font-mono text-sm font-medium text-foreground").children(
              v.key,
              diff ? h.span.attr("class", cn("flex items-center gap-1 font-sans text-xs font-normal", toneText.warning)).children(Icon(h, TriangleAlertIcon, { size: 12 }), "Differs") : ""
            ),
            ENVS.map((e) => {
              const value = v.values[e.id]
              return h.span.key(e.id).children(
                value === undefined
                  ? h.span.attr("class", "text-sm text-muted-foreground").children("Not set")
                  : h.span
                    .attr("class", cn("inline-block rounded-md border px-2 py-0.5 font-mono text-xs", chipTones[order.indexOf(value) % 3]))
                    .attr("aria-label", `${e.label} fingerprint ${model.prints[value] ?? "pending"}`)
                    .children(model.prints[value] ?? "······")
              )
            })
          )
          return h.li.key(v.key).attr("class", "border-b border-border last:border-b-0").children(
            diff
              ? h.button
                .attr("type", "button")
                .attr("aria-expanded", open ? "true" : "false")
                .attr("aria-label", `${v.key} differs between environments, ${open ? "hide" : "show"} the difference`)
                .attr("class", "block w-full cursor-pointer rounded-md text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
                .on("click", Message.ToggledCompare({ key: v.key }))
                .children(row)
              : row,
            open && diff ? diffBlock(v) : ""
          )
        })
      )
    )

    const addForm = h.form
      .attr("class", "flex flex-col gap-4 border-t border-border px-5 py-5")
      .attr("aria-label", "Add a variable")
      .on("submit", () => Message.SubmittedAdd())
      .children(
        h.div.attr("class", "grid grid-cols-2 gap-6").children(
          h.div.attr("class", "flex flex-col gap-2").children(
            h.label.attr("for", "env-vars-add-key").attr("class", label).children("Key"),
            Input(h, { className: "h-10 font-mono text-base" })
              .attr("id", "env-vars-add-key")
              .attr("placeholder", "CLINIC_TIMEZONE")
              .attr("autocomplete", "off")
              .attr("autocapitalize", "characters")
              .attr("aria-invalid", model.addError === "" ? undefined : "true")
              .attr("aria-describedby", model.addError === "" ? undefined : "env-vars-add-error")
              .value(model.addKey)
              .on("input", ({ value }: { readonly value: string }) => Message.TypedAddKey({ value }))
              .onMount(FocusOnMount({}))
          ),
          h.div.attr("class", "flex flex-col gap-2").children(
            h.label.attr("for", "env-vars-add-value").attr("class", label).children("Value"),
            Input(h, { className: "h-10 font-mono text-base" })
              .attr("id", "env-vars-add-value")
              .attr("placeholder", "Europe/Dublin")
              .attr("autocomplete", "off")
              .attr("type", model.addSensitive ? "password" : "text")
              .value(model.addValue)
              .on("input", ({ value }: { readonly value: string }) => Message.TypedAddValue({ value }))
          )
        ),
        h.div.attr("class", "flex flex-wrap items-center gap-x-5 gap-y-2").children(
          h.label.attr("for", "env-vars-add-sensitive").attr("class", "flex cursor-pointer items-center gap-2 text-sm").children(
            Checkbox(h, { key: "env-vars-add-sensitive", id: "env-vars-add-sensitive", checked: model.addSensitive, onCheckedChange: (on) => Message.SetAddSensitive({ on }) }),
            "Sensitive, write-only after saving"
          ),
          ENVS.map((e) => {
            const id = `env-vars-add-${e.id}`
            const on = model.addEnvs.includes(e.id)
            return h.label.key(id).attr("for", id).attr("class", "flex cursor-pointer items-center gap-2 text-xs").children(
              Checkbox(h, { key: id, id, checked: on, className: checkboxGreen, onCheckedChange: (next) => Message.SetAddEnv({ env: e.id, on: next }) }),
              h.span.attr("class", cn("font-medium", on ? "text-foreground" : "text-muted-foreground")).children(e.short)
            )
          })
        ),
        model.addError === ""
          ? ""
          : h.p.attr("id", "env-vars-add-error").attr("role", "alert").attr("class", cn("text-xs", toneText.danger)).children(model.addError),
        h.div.attr("class", "flex justify-end gap-2").children(
          Button(h, { variant: "ghost", className: "h-10 px-4 font-semibold text-foreground" }).on("click", Message.ClosedAdd()).children("Cancel"),
          Button(h, { className: "h-10 px-5 font-semibold" }).attr("type", "submit").children("Add variable")
        )
      )

    const parsed = parseEnv(model.importText)
    const ready = parsed.filter((e) => e.problem === null)
    const envLabel = ENVS.find((e) => e.id === model.importEnv)?.label ?? ""
    const importForm = h.section
      .attr("aria-label", "Import a .env file")
      .attr("class", cn("flex flex-col gap-4 border-t border-border px-5 py-5"))
      .dropTarget({ accepts: ["Files"], dropEffect: "copy" })
      .on("drop", ({ files }: { readonly files: ReadonlyArray<File> }) => Message.ChoseFiles({ files }))
      .children(
        h.div.attr("class", "grid grid-cols-[1fr_1fr] gap-6").children(
          h.div.attr("class", "flex min-w-0 flex-col gap-2").children(
            h.label.attr("for", "env-vars-import-text").attr("class", label).children("Paste a .env file, or choose or drop one"),
            Textarea(h, { className: "h-40 resize-none whitespace-pre font-mono text-sm leading-6" })
              .attr("id", "env-vars-import-text")
              .attr("spellcheck", "false")
              .attr("placeholder", "KEY=value")
              .value(model.importText)
              .on("input", ({ value }: { readonly value: string }) => Message.TypedImport({ value }))
              .onMount(FocusOnMount({})),
            h.div.attr("class", "flex items-center gap-3").children(
              h.label
                .attr("class", "relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm font-semibold text-foreground hover:bg-secondary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring")
                .children(
                  Icon(h, Upload, { size: 14 }),
                  "Choose a file",
                  h.input
                    .attr("type", "file")
                    .attr("accept", ".env,.txt,text/plain")
                    .attr("class", "sr-only")
                    .attr("aria-label", "Choose a .env file")
                    .value("")
                    .on("change", ({ files }: { readonly files: ReadonlyArray<File> }) => Message.ChoseFiles({ files }))
                ),
              h.button
                .attr("type", "button")
                .attr("class", "cursor-pointer rounded-md px-2 py-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
                .on("click", Message.TypedImport({ value: SAMPLE_ENV }))
                .children("Use an example"),
              h.span.attr("role", "status").attr("class", "text-xs text-muted-foreground").children(model.importNote)
            )
          ),
          h.div.attr("class", "flex min-w-0 flex-col gap-2").children(
            h.p.attr("class", label).attr("aria-live", "polite").children(
              parsed.length === 0 ? "Nothing to import yet" : `${ready.length} of ${parsed.length} keys ready`
            ),
            h.ul.attr("aria-label", "Parsed keys").attr("class", "flex max-h-40 flex-col gap-2 overflow-auto pr-1").children(
              parsed.map((e) => {
                const exists = model.vars.some((v) => v.key === e.key)
                const note = problemNote(e, exists && e.problem === null)
                return h.li.key(`${e.line}-${e.key}`).attr("class", "flex items-start gap-2").children(
                  e.problem === null
                    ? Icon(h, exists ? Check : CircleCheckIcon, { size: 14, className: cn("mt-0.5 shrink-0", toneText.success) })
                    : Icon(h, TriangleAlertIcon, { size: 14, className: cn("mt-0.5 shrink-0", toneText.warning) }),
                  h.span.attr("class", "flex min-w-0 flex-col").children(
                    h.span.attr("class", cn("break-all font-mono text-xs text-foreground", e.problem !== null && "line-through decoration-muted-foreground")).children(e.key === "" ? "(no name)" : e.key),
                    note === "" ? "" : h.span.attr("class", "text-xs text-muted-foreground").children(note)
                  )
                )
              })
            )
          )
        ),
        h.div.attr("class", "flex items-center justify-between gap-3").children(
          h.div.attr("class", "flex items-center gap-3").children(
            h.span.attr("class", "text-sm text-muted-foreground").children("Import into"),
            Segmented(h, {
              key: "env-vars-import-env",
              label: "Import into",
              value: model.importEnv,
              options: ENVS.map((e) => ({ value: e.id, label: e.label })),
              onChange: (value) => Message.PickedImportEnv({ value })
            })
          ),
          h.div.attr("class", "flex items-center gap-2").children(
            Button(h, { variant: "ghost", className: "h-10 px-4 font-semibold text-foreground" }).on("click", Message.ClosedImport()).children("Cancel"),
            Button(h, { className: "h-10 px-5 font-semibold", disabled: ready.length === 0 })
              .attr("aria-label", `Import ${ready.length} ${ready.length === 1 ? "key" : "keys"} into ${envLabel}`)
              .on("click", Message.Imported())
              .children(`Import ${ready.length} ${ready.length === 1 ? "key" : "keys"}`)
          )
        )
      )

    return Card(h, { className: "w-full overflow-hidden rounded-2xl" }).attr("aria-label", "Environment variables").children(
      h.div.attr("class", "flex items-start justify-between gap-6 border-b border-border px-5 pb-5 pt-5").children(
        h.div.children(
          h.h2.attr("class", "text-base font-semibold text-foreground").children("Environment variables"),
          h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children(
            h.span.attr("class", "font-mono").children("booking-api"),
            `, ${model.vars.length} ${model.vars.length === 1 ? "key" : "keys"} in ${ENVS.length} environments`
          )
        ),
        h.div.attr("class", "flex items-center gap-3").children(
          Button(h, { variant: "outline", className: "h-10 gap-2 px-4 font-semibold text-foreground", disabled: model.importing })
            .on("click", Message.OpenedImport())
            .children(Icon(h, Upload, { size: 14 }), "Import .env"),
          Button(h, { className: "h-10 gap-2 px-4 font-semibold", disabled: model.adding })
            .on("click", Message.OpenedAdd())
            .children(Icon(h, Plus, { size: 14 }), "Add variable")
        )
      ),
      model.adding ? addForm : "",
      model.importing ? importForm : "",
      h.div.attr("class", "flex items-center justify-between gap-4 px-5 py-5").children(
        h.div.attr("class", "relative w-[14.5rem]").children(
          Icon(h, Search, { size: 14, className: "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" }),
          Input(h, { className: "h-10 border-transparent bg-background pl-9 font-mono text-base" })
            .attr("type", "text")
            .attr("aria-label", "Search keys")
            .attr("placeholder", "Search keys")
            .attr("autocomplete", "off")
            .value(model.query)
            .on("input", ({ value }: { readonly value: string }) => Message.Searched({ value }))
        ),
        Segmented(h, {
          key: "env-vars-tab",
          label: "View",
          value: model.tab,
          options: [
            { value: "variables", label: "Variables" },
            { value: "compare", label: "Compare" }
          ],
          onChange: (value) => Message.PickedTab({ value })
        })
      ),
      shown.length === 0
        ? h.p.attr("class", "px-5 pb-10 pt-4 text-center text-sm text-muted-foreground").children(`No key matches “${model.query.trim()}”.`)
        : model.tab === "compare"
        ? compare
        : h.ul.attr("aria-label", "Variables").attr("class", "pb-2").children(shown.map(variableRow)),
      h.p.attr("role", "status").attr("class", "sr-only").children(model.notice)
    )
  }
})
