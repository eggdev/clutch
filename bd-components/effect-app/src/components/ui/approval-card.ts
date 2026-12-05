import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_UP, installCss, POP_IN, rawSvg, shape } from "./_ai-shared.ts"

// ApprovalCard: human-in-the-loop questions the agent asks before acting.
// One question at a time; ring-dot pager shows progress; the arrow button
// advances and sends on the last question. Radio questions auto-advance.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// A radio pick advances (or sends) 480 ms later. The original starts one
// uncancelled `setTimeout` per pick, whose callback keeps the `qi` and the
// answers of the render the pick was made in. Here each pick adds a pending
// entry with those same facts, and one mount on the root starts a 480 ms
// timer for each new entry and sends `AutoAdvanced` when it fires.

installCss("bui-approval-card-keyframes", `${FADE_UP}\n${POP_IN}`)

export interface ApprovalQuestion {
  readonly q: string
  readonly type: "radio" | "check"
  readonly options: ReadonlyArray<string>
}

const DEFAULT_QUESTIONS: ReadonlyArray<ApprovalQuestion> = [
  {
    q: "How many flavors should we launch?",
    type: "radio",
    options: ["Three (core line)", "Five (full case)", "Just one hero"]
  },
  {
    q: "Which mix-ins should we stock?",
    type: "check",
    options: ["Chocolate chips", "Waffle bits", "Sprinkles"]
  },
  {
    q: "Which market do we enter first?",
    type: "radio",
    options: ["Food trucks", "Grocery freezers", "Scoop shops"]
  }
]

const QuestionSchema = Schema.Struct({
  q: Schema.String,
  type: Schema.Literals(["radio", "check"]),
  options: Schema.Array(Schema.String)
})

const Pending = Schema.Struct({ id: Schema.Number, last: Schema.Boolean, payload: Schema.String })

const ApprovalMessage = UiSchema.TaggedEnum({
  Picked: { index: Schema.Number },
  CustomTyped: { value: Schema.String },
  Went: { to: Schema.Number },
  Stepped: { delta: Schema.Number },
  SendPressed: {},
  Restarted: {},
  AutoAdvanced: { id: Schema.Number }
})

export const ApprovalEvents = UiSchema.TaggedEnum({
  Submitted: { answers: Schema.Record(Schema.String, Schema.Array(Schema.String)) }
})

const AutoAdvance = behavior(
  "ApprovalAutoAdvance",
  { pending: Schema.String },
  ({ args, send }) => {
    const scheduled = new Set<number>()
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const schedule = (json: string) => {
      for (const id of JSON.parse(json) as ReadonlyArray<number>) {
        if (scheduled.has(id)) continue
        scheduled.add(id)
        const timer = setTimeout(() => {
          timers.delete(timer)
          send(ApprovalMessage.AutoAdvanced({ id }) as never)
        }, 480)
        timers.add(timer)
      }
    }
    schedule(args.pending)
    return Object.assign(() => timers.forEach(clearTimeout), {
      update: (next: { readonly pending: string }) => schedule(next.pending)
    })
  },
  { restart: "update" }
)

type Answers = Readonly<Record<string, ReadonlyArray<number>>>
type Custom = Readonly<Record<string, string>>

// The answers as the original's `submit` builds them.
const collect = (questions: ReadonlyArray<ApprovalQuestion>, answers: Answers, custom: Custom) =>
  Object.fromEntries(
    questions.map((qu, i) => {
      const typed = custom[String(i)]?.trim()
      return [
        String(i),
        [
          ...(answers[String(i)] ?? []).map((idx) => qu.options[idx]!),
          ...(typed ? [typed] : [])
        ]
      ]
    })
  )

const tick = <M>(h: Html.H<M>) =>
  rawSvg(
    h,
    {
      width: "12",
      height: "12",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "3",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    },
    shape(h, "path", { d: "M20 6L9 17l-5-5" })
  )

const chevron = <M>(h: Html.H<M>, d: string) =>
  rawSvg(
    h,
    {
      width: "14",
      height: "14",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2.2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    },
    shape(h, "path", { d })
  )

export const ApprovalCardComponent = Html.component({
  name: "ApprovalCard",
  props: Schema.Struct({ questions: Schema.Array(QuestionSchema), className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    qi: Schema.Number,
    answers: Schema.Record(Schema.String, Schema.Array(Schema.Number)),
    custom: Schema.Record(Schema.String, Schema.String),
    sent: Schema.Boolean,
    pending: Schema.Array(Pending),
    nextId: Schema.Number
  }),
  message: ApprovalMessage,
  events: ApprovalEvents
}).make({
  init: () => ({ qi: 0, answers: {}, custom: {}, sent: false, pending: [], nextId: 1 }),
  update: {
    Picked: ($, { index }) => {
      const { questions } = $.props
      const { qi, answers, custom } = $.model
      const question = questions[qi]!
      const key = String(qi)
      const picked = answers[key] ?? []
      const next =
        question.type === "radio"
          ? [index]
          : picked.includes(index)
          ? picked.filter((item) => item !== index)
          : [...picked, index]
      const step = $.evolve({ answers: { ...answers, [key]: next } })
      if (question.type !== "radio") return step
      return step.evolve({
        custom: { ...custom, [key]: "" },
        pending: [
          ...$.model.pending,
          { id: $.model.nextId, last: qi === questions.length - 1, payload: JSON.stringify(collect(questions, answers, custom)) }
        ],
        nextId: $.model.nextId + 1
      })
    },
    CustomTyped: ($, { value }) => {
      const key = String($.model.qi)
      const step = $.evolve({ custom: { ...$.model.custom, [key]: value } })
      return $.props.questions[$.model.qi]!.type === "radio"
        ? step.evolve({ answers: { ...$.model.answers, [key]: [] } })
        : step
    },
    Went: ($, { to }) => $.evolve({ qi: to }),
    Stepped: ($, { delta }) =>
      $.evolve({ qi: Math.min($.props.questions.length - 1, Math.max(0, $.model.qi + delta)) }),
    SendPressed: ($) => {
      const { questions } = $.props
      const { qi, answers, custom } = $.model
      const last = qi === questions.length - 1
      const hasAnswer = (answers[String(qi)] ?? []).length > 0 || Boolean(custom[String(qi)]?.trim())
      if (!hasAnswer) return $.model
      return last
        ? $.evolve({ sent: true }).emit(ApprovalEvents.Submitted({ answers: collect(questions, answers, custom) }))
        : $.evolve({ qi: qi + 1 })
    },
    Restarted: ($) => $.evolve({ qi: 0, answers: {}, custom: {}, sent: false }),
    AutoAdvanced: ($, { id }) => {
      const entry = $.model.pending.find((p) => p.id === id)
      if (entry === undefined) return $.model
      const step = $.evolve({ pending: $.model.pending.filter((p) => p.id !== id) })
      return entry.last
        ? step.evolve({ sent: true }).emit(ApprovalEvents.Submitted({ answers: JSON.parse(entry.payload) }))
        : step.evolve({ qi: Math.min($.props.questions.length - 1, $.model.qi + 1) })
    }
  },
  view: (h, model) => {
    const { questions, className } = h.props
    const { qi, answers, custom, sent } = model
    const question = questions[qi]!
    const last = qi === questions.length - 1
    const selected = answers[String(qi)] ?? []
    const hasAnswer = selected.length > 0 || Boolean(custom[String(qi)]?.trim())

    const sentView = h.div
      .key("sent")
      .attr("class", "flex h-[9.25rem] flex-col items-center justify-center gap-2")
      .children(
        h.span
          .attr("class", "flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground")
          .style({ animation: "bui-pop-in 300ms cubic-bezier(0.23,1,0.32,1) both" })
          .children(
            rawSvg(
              h,
              {
                width: "12",
                height: "12",
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "3",
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                "aria-hidden": "true"
              },
              shape(h, "path", { d: "M20 6L9 17l-5-5" })
            )
          ),
        h.span
          .attr("class", "text-[0.8125rem] font-medium text-foreground")
          .style({ animation: "bui-fade-up 350ms cubic-bezier(0.23,1,0.32,1) 100ms both" })
          .children("Answers sent"),
        h.button
          .attr("type", "button")
          .on("click", ApprovalMessage.Restarted())
          .attr("class", "text-[0.75rem] font-medium text-primary hover:underline")
          .children("Start over")
      )

    const questionView = h.div
      .key(`q-${qi}`)
      .attr("class", "p-3.5 pb-2.5")
      .style({ animation: "bui-fade-up 350ms cubic-bezier(0.23,1,0.32,1) both" })
      .children(
        h.span.attr("class", "text-[0.8125rem] font-medium text-foreground").children(question.q),
        h.div.attr("class", "mt-2 flex flex-col gap-0.5").children(
          question.options.map((option, i) => {
            const on = selected.includes(i)
            return h.button
              .key(String(i))
              .attr("type", "button")
              .attr("aria-pressed", on ? "true" : "false")
              .on("click", ApprovalMessage.Picked({ index: i }))
              .attr(
                "class",
                "-mx-1.5 flex items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )
              .children(
                h.span
                  .attr(
                    "class",
                    cn(
                      "flex size-4 shrink-0 items-center justify-center transition-colors duration-base",
                      question.type === "radio" ? "rounded-full" : "rounded-[0.3125rem]",
                      on
                        ? "bg-primary text-primary-foreground"
                        : "text-transparent shadow-[inset_0_0_0_0.0938rem_var(--border)]"
                    )
                  )
                  .children(
                    question.type === "radio"
                      ? h.span
                        .attr("class", "size-1.5 rounded-full bg-primary-foreground transition-transform duration-base")
                        .style({ transform: on ? "scale(1)" : "scale(0)" })
                      : tick(h)
                  ),
                h.span
                  .attr("class", cn("text-[0.8125rem] transition-colors duration-base", on ? "text-foreground" : "text-foreground/70"))
                  .children(option)
              )
          }),
          h.label
            .key("custom")
            .attr(
              "class",
              "-mx-1.5 flex items-center gap-2 rounded-md px-1.5 py-1 transition-colors duration-fast focus-within:bg-accent hover:bg-accent"
            )
            .children(
              h.span.attr("aria-hidden", "true").attr("class", "size-4 shrink-0"),
              h.input
                .value(custom[String(qi)] ?? "")
                .on("input", ({ value }: { readonly value: string }) => ApprovalMessage.CustomTyped({ value }))
                .attr("placeholder", "Type something")
                .attr("aria-label", "Custom answer")
                .attr(
                  "class",
                  "min-w-0 flex-1 bg-transparent text-[0.8125rem] text-foreground outline-none placeholder:text-muted-foreground"
                )
            )
        )
      )

    const dotStyle = (i: number) =>
      i === qi && !sent
        ? { width: "9px", height: "9px", border: "2.5px solid var(--foreground)" }
        : sent || i < qi
        ? { width: "7px", height: "7px", background: "var(--muted-foreground)" }
        : { width: "7px", height: "7px", border: "1.5px solid var(--muted-foreground)" }

    return h.div
      .attr("class", cn("flex w-full max-w-[20rem] flex-col items-stretch", className))
      .onMount(AutoAdvance({ pending: JSON.stringify(model.pending.map((p) => p.id)) }))
      .children(
        h.div.attr("class", "w-full self-start overflow-hidden rounded-xl border border-border bg-card shadow-sm").children(
          sent ? sentView : questionView,
          // footer: ring-dot pager + send arrow
          h.div.attr("class", "flex items-center justify-between border-t border-border bg-muted/40 px-3.5 py-2").children(
            h.span.attr("class", "flex items-center gap-2").children(
              h.button
                .attr("type", "button")
                .attr("aria-label", "Previous")
                .attr("disabled", qi === 0 || sent ? "" : undefined)
                .on("click", ApprovalMessage.Stepped({ delta: -1 }))
                .attr(
                  "class",
                  "flex size-6 items-center justify-center rounded-[0.3125rem] text-muted-foreground transition-colors duration-fast enabled:hover:bg-accent enabled:hover:text-foreground disabled:opacity-35"
                )
                .children(chevron(h, "M15 18l-6-6 6-6")),
              h.span.attr("class", "flex items-center gap-1").children(
                questions.map((_, i) =>
                  h.button
                    .key(String(i))
                    .attr("type", "button")
                    .attr("aria-label", `Go to question ${i + 1}`)
                    .attr("aria-current", i === qi && !sent ? "step" : undefined)
                    .attr("disabled", sent ? "" : undefined)
                    .on("click", ApprovalMessage.Went({ to: i }))
                    .attr("class", "rounded-full transition-all duration-slow disabled:cursor-default")
                    .style(dotStyle(i))
                )
              ),
              h.button
                .attr("type", "button")
                .attr("aria-label", "Next")
                .attr("disabled", last || sent ? "" : undefined)
                .on("click", ApprovalMessage.Stepped({ delta: 1 }))
                .attr(
                  "class",
                  "flex size-6 items-center justify-center rounded-[0.3125rem] text-muted-foreground transition-colors duration-fast enabled:hover:bg-accent enabled:hover:text-foreground disabled:opacity-35"
                )
                .children(chevron(h, "M9 6l6 6-6 6"))
            ),
            sent
              ? null
              : h.button
                .key("send")
                .attr("type", "button")
                .attr("aria-label", last ? "Send answers" : "Next question")
                .attr("disabled", hasAnswer ? undefined : "")
                .on("click", ApprovalMessage.SendPressed())
                .attr(
                  "class",
                  cn(
                    "flex size-7 items-center justify-center rounded-[0.5rem] transition-[background-color,color,transform] duration-base enabled:active:scale-[0.96]",
                    hasAnswer
                      ? "bg-primary text-primary-foreground shadow-[inset_0_0.0625rem_0_oklch(1_0_0/0.14)]"
                      : "bg-muted text-muted-foreground"
                  )
                )
                .children(
                  rawSvg(
                    h,
                    {
                      width: "14",
                      height: "14",
                      viewBox: "0 0 24 24",
                      fill: "none",
                      stroke: "currentColor",
                      "stroke-width": "2.5",
                      "stroke-linecap": "round",
                      "stroke-linejoin": "round",
                      "aria-hidden": "true"
                    },
                    shape(h, "path", { d: "M12 19V5M5 12l7-7 7 7" })
                  )
                )
          )
        )
      )
  }
})

export interface ApprovalCardOptions<M> {
  readonly key?: string | undefined
  readonly questions?: ReadonlyArray<ApprovalQuestion> | undefined
  /** `onSubmit`: the answers, by question number. */
  readonly onSubmit?: ((answers: Record<number, ReadonlyArray<string>>) => M | undefined) | undefined
  readonly className?: string | undefined
}

const ApprovalCard = <M>(h: Html.H<M>, options: ApprovalCardOptions<M> = {}) =>
  ApprovalCardComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      questions: options.questions ?? DEFAULT_QUESTIONS,
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { Submitted: ({ answers }) => options.onSubmit?.(answers as Record<number, ReadonlyArray<string>>) }
  })

export { ApprovalCard }
