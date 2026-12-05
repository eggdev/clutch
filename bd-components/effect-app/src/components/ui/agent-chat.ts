import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_UP, installCss, rawSvg, shape } from "./_ai-shared.ts"

// AgentChat: interactive chat panel with tabs, labeled tool replies, and a
// composer. The reply sequence begins only after the user sends.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// The reply sequence is the original's: after a send, 500 ms to the first
// reply, 1400 ms to the second, 1200 ms to done. One mount on the root runs
// the timer for the current phase and starts the next when the phase changes.

installCss("bui-agent-chat-keyframes", FADE_UP)

const Phase = Schema.Literals(["idle", "sent", "reply1", "reply2", "done"])
type Phase = typeof Phase.Type

const NEXT_PHASE: Partial<Record<Phase, { readonly after: number; readonly phase: Phase }>> = {
  sent: { after: 500, phase: "reply1" },
  reply1: { after: 1400, phase: "reply2" },
  reply2: { after: 1200, phase: "done" }
}

const AgentChatMessageSchema = UiSchema.TaggedEnum({
  TabSelected: { tab: Schema.String },
  Typed: { value: Schema.String },
  Submitted: {},
  PhaseAdvanced: { phase: Phase }
})

const Sequence = behavior("AgentChatSequence", { phase: Phase }, ({ args, send }) => {
  const step = NEXT_PHASE[args.phase]
  if (step === undefined) return
  const t = setTimeout(() => send(AgentChatMessageSchema.PhaseAdvanced({ phase: step.phase }) as never), step.after)
  return () => clearTimeout(t)
})

// The composer is a `role="presentation"` box: a click anywhere in it focuses
// the input.
const FocusInput = behavior("AgentChatFocusInput", {}, ({ node }) => {
  const onClick = () => node.querySelector("input")?.focus()
  node.addEventListener("click", onClick)
  return () => node.removeEventListener("click", onClick)
})

const ReplySection = <M>(
  h: Html.H<M>,
  key: string,
  options: { readonly label: string; readonly sub: string; readonly time: string; readonly body: string; readonly resolving?: boolean }
) =>
  h.div
    .key(key)
    .attr("class", "flex w-full flex-col gap-1.5 transition-[opacity,filter,transform] duration-slow")
    .style({
      opacity: options.resolving ? "0.55" : "1",
      filter: options.resolving ? "blur(0.5px)" : "blur(0)",
      transform: options.resolving ? "scale(0.985)" : "scale(1)",
      transformOrigin: "top left",
      transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
      animation: "bui-fade-up 400ms cubic-bezier(0.23,1,0.32,1) both"
    })
    .children(
      h.div.attr("class", "flex items-center gap-1 text-[0.75rem] leading-[1.3]").children(
        h.span.attr("class", "font-medium text-foreground").children(options.label),
        h.span.attr("class", "text-foreground/70").children(options.sub),
        h.span.attr("class", "text-foreground").children(`for ${options.time}`)
      ),
      h.p.attr("class", "text-[0.8125rem] leading-normal text-foreground").children(options.body)
    )

const headerIcon = <M>(h: Html.H<M>, i: number) => {
  switch (i) {
    case 0:
      return shape(h, "path", { d: "M12 5v14M5 12h14" })
    case 1:
      return shape(h, "g", {}, shape(h, "circle", { cx: "12", cy: "12", r: "9" }), shape(h, "path", { d: "M12 7v5l3 2" }))
    default:
      return shape(
        h,
        "g",
        { fill: "currentColor", stroke: "none" },
        shape(h, "circle", { cx: "5", cy: "12", r: "1.8" }),
        shape(h, "circle", { cx: "12", cy: "12", r: "1.8" }),
        shape(h, "circle", { cx: "19", cy: "12", r: "1.8" })
      )
  }
}

export const AgentChatComponent = Html.component({
  name: "AgentChat",
  props: Schema.Struct({
    tabs: Schema.Array(Schema.String),
    placeholder: Schema.String,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    phase: Phase,
    draft: Schema.String,
    submitted: Schema.String,
    tab: Schema.String
  }),
  message: AgentChatMessageSchema
}).make({
  init: ($) => ({
    phase: "done" as Phase,
    draft: "",
    submitted: "Compare mint chip to last summer",
    tab: $.props.tabs[0] ?? ""
  }),
  update: {
    TabSelected: ($, { tab }) => $.evolve({ tab }),
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Submitted: ($) => {
      if ($.model.draft.trim().length === 0) return $.model
      return $.evolve({ submitted: $.model.draft.trim(), draft: "", phase: "sent" })
    },
    PhaseAdvanced: ($, { phase }) => $.evolve({ phase })
  },
  view: (h, model) => {
    const { tabs, placeholder, className } = h.props
    const { phase, draft, submitted, tab } = model
    const sent = phase !== "idle"
    const canSend = draft.trim().length > 0
    return h.div
      .attr(
        "class",
        cn(
          "flex h-[18rem] w-full max-w-[23.75rem] flex-col self-start overflow-hidden rounded-xl border border-border bg-card shadow-sm",
          className
        )
      )
      .onMount(Sequence({ phase }))
      .children(
        // header: tabs + actions
        h.div.attr("class", "flex shrink-0 items-center justify-between border-b border-border p-1.5").children(
          h.div.attr("class", "flex items-center").children(
            tabs.map((item) =>
              h.button
                .key(item)
                .attr("type", "button")
                .attr("aria-pressed", tab === item ? "true" : "false")
                .on("click", AgentChatMessageSchema.TabSelected({ tab: item }))
                .attr(
                  "class",
                  cn(
                    "rounded-[0.375rem] px-2 py-[0.1875rem] text-[0.8125rem] text-foreground transition-[background-color,opacity] duration-fast",
                    tab === item ? "bg-muted" : "opacity-50 hover:opacity-75"
                  )
                )
                .children(item)
            )
          ),
          h.div.attr("class", "flex items-center gap-1").children(
            [0, 1, 2].map((i) =>
              h.button
                .key(String(i))
                .attr("type", "button")
                .attr("aria-label", "Action")
                .attr(
                  "class",
                  "flex size-6 items-center justify-center rounded-[0.375rem] text-muted-foreground transition-colors duration-fast hover:bg-accent hover:text-foreground"
                )
                .children(
                  rawSvg(
                    h,
                    {
                      width: "15",
                      height: "15",
                      viewBox: "0 0 24 24",
                      fill: "none",
                      stroke: "currentColor",
                      "stroke-width": "2",
                      "stroke-linecap": "round",
                      "stroke-linejoin": "round",
                      "aria-hidden": "true"
                    },
                    headerIcon(h, i)
                  )
                )
            )
          )
        ),
        // conversation: fixed region so the card never changes shape
        h.div
          .attr(
            "class",
            "flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3 pt-2.5 pb-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          )
          .children(
            h.div.attr("class", "flex justify-end pl-14").children(
              h.div
                .attr(
                  "class",
                  "rounded-xl bg-muted px-3 py-1.5 text-[0.8125rem] leading-[1.4] text-foreground transition-[opacity,transform] duration-slow"
                )
                .style({
                  opacity: sent ? "1" : "0",
                  transform: sent ? "translateY(0)" : "translateY(10px)",
                  transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)"
                })
                .children(submitted)
            ),
            phase === "reply1" || phase === "reply2" || phase === "done"
              ? ReplySection(h, "reply1", {
                label: "Sales History",
                sub: "Flavor Data",
                time: "4s",
                body: "Pulled 3 summers of mint chip sales for comparison."
              })
              : null,
            phase === "reply2" || phase === "done"
              ? ReplySection(h, "reply2", {
                label: "Comparison",
                sub: "Trend Detection",
                time: "2s",
                body: "Mint chip is up 12% with stronger weekend peaks.",
                resolving: phase === "reply2"
              })
              : null
          ),
        // composer
        h.div.attr("class", "mt-auto shrink-0 p-1.5").children(
          h.div
            .attr("role", "presentation")
            .attr(
              "class",
              "flex cursor-text flex-col gap-2 rounded-md border border-border bg-muted/50 p-2.5 transition-[border-color] duration-fast focus-within:border-ring has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring"
            )
            .onMount(FocusInput({}))
            .children(
              h.input
                .value(draft)
                .on("input", ({ value }: { readonly value: string }) => AgentChatMessageSchema.Typed({ value }))
                .on("keydown", ({ key }: { readonly key: string }) => (key === "Enter" ? AgentChatMessageSchema.Submitted() : undefined))
                .attr("placeholder", placeholder)
                .attr("aria-label", "Chat prompt")
                .attr(
                  "class",
                  "min-h-[1.125rem] bg-transparent text-[0.8125rem] leading-[1.4] text-foreground outline-none placeholder:text-muted-foreground"
                ),
              h.div.attr("class", "flex items-center justify-end").children(
                h.button
                  .attr("type", "button")
                  .attr("aria-label", "Send")
                  .attr("disabled", canSend ? undefined : "")
                  .on("click", AgentChatMessageSchema.Submitted())
                  .attr(
                    "class",
                    cn(
                      "flex size-7 items-center justify-center rounded-[0.5rem] transition-[background-color,color,transform] duration-base enabled:active:scale-[0.96]",
                      canSend ? "bg-primary text-primary-foreground" : "bg-border text-muted-foreground"
                    )
                  )
                  .children(
                    rawSvg(
                      h,
                      {
                        width: "16",
                        height: "16",
                        viewBox: "0 0 24 24",
                        fill: "none",
                        stroke: "currentColor",
                        "stroke-width": "2.4",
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
      )
  }
})

export interface AgentChatOptions {
  readonly key?: string | undefined
  readonly tabs?: ReadonlyArray<string> | undefined
  readonly placeholder?: string | undefined
  readonly className?: string | undefined
}

const AgentChat = <M>(h: Html.H<M>, options: AgentChatOptions = {}) =>
  AgentChatComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      tabs: options.tabs ?? ["Flavors", "Suppliers"],
      placeholder: options.placeholder ?? "Prompt or tag a flavor with @",
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

// -----------------------------------------------------------------------------
// Standalone parts kept for the showcase bundle contract.
// -----------------------------------------------------------------------------

export interface AgentChatStep {
  readonly label: string
  readonly meta?: string | undefined
}

export interface AgentChatMessageOptions {
  readonly role?: "user" | "assistant" | undefined
  readonly steps?: ReadonlyArray<AgentChatStep> | undefined
  readonly className?: string | undefined
}

/** One message. Returns the content `<div>`: chain the message text as its children. */
const AgentChatMessage = <M>(h: Html.H<M>, options: AgentChatMessageOptions = {}) => {
  const { role = "assistant", steps, className } = options
  if (role === "user") {
    return h.div
      .attr("class", "max-w-[85%] rounded-xl bg-muted px-3 py-1.5 text-[0.8125rem] text-foreground")
      .forward((body: any) => h.div.attr("class", cn("flex justify-end", className)).children(body)) as any
  }
  return h.div
    .attr("class", "text-[0.8125rem] leading-normal text-foreground")
    .forward((body: any) =>
      h.div.attr("class", cn("flex flex-col gap-1.5", className)).children(
        steps && steps.length > 0
          ? h.div.attr("class", "flex items-center gap-1 text-[0.75rem]").children(
            steps.map((step, i) =>
              h.span.key(String(i)).attr("class", "flex items-center gap-1").children(
                h.span.attr("class", "font-medium text-foreground").children(step.label),
                step.meta ? h.span.attr("class", "text-foreground/70").children(step.meta) : null
              )
            )
          )
          : null,
        body
      )
    ) as any
}

const ComposerMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Submitted: {}
})

export const AgentChatComposerEvents = UiSchema.TaggedEnum({
  Submitted: { value: Schema.String }
})

export const AgentChatComposerComponent = Html.component({
  name: "AgentChatComposer",
  props: Schema.Struct({ placeholder: Schema.String, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({ value: Schema.String }),
  message: ComposerMessage,
  events: AgentChatComposerEvents
}).make({
  init: () => ({ value: "" }),
  update: {
    Typed: ($, { value }) => $.evolve({ value }),
    Submitted: ($) => {
      if ($.model.value.trim().length === 0) return $.model
      return $.evolve({ value: "" }).emit(AgentChatComposerEvents.Submitted({ value: $.model.value.trim() }))
    }
  },
  view: (h, model) => {
    const { placeholder, className } = h.props
    const canSend = model.value.trim().length > 0
    return h.form
      .on("submit", () => ComposerMessage.Submitted(), { preventDefault: true })
      .attr(
        "class",
        cn(
          "flex items-center gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-1.5 focus-within:border-ring has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring",
          className
        )
      )
      .children(
        h.input
          .value(model.value)
          .on("input", ({ value }: { readonly value: string }) => ComposerMessage.Typed({ value }))
          .attr("placeholder", placeholder)
          .attr("aria-label", placeholder)
          .attr(
            "class",
            "min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          ),
        h.button
          .attr("type", "submit")
          .attr("aria-label", "Send")
          .attr("disabled", canSend ? undefined : "")
          .attr(
            "class",
            cn(
              "flex size-6 shrink-0 items-center justify-center rounded-md transition-colors",
              canSend ? "bg-primary text-primary-foreground" : "bg-border text-muted-foreground"
            )
          )
          .children(
            rawSvg(
              h,
              { viewBox: "0 0 16 16", fill: "none", class: "size-3.5", "aria-hidden": "true" },
              shape(h, "path", {
                d: "M8 12.5v-9M4.5 7 8 3.5 11.5 7",
                stroke: "currentColor",
                "stroke-width": "1.5",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
              })
            )
          )
      )
  }
})

export interface AgentChatComposerOptions<M> {
  readonly key?: string | undefined
  readonly placeholder?: string | undefined
  readonly onSubmit?: ((value: string) => M | undefined) | undefined
  readonly className?: string | undefined
}

const AgentChatComposer = <M>(h: Html.H<M>, options: AgentChatComposerOptions<M> = {}) =>
  AgentChatComposerComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      placeholder: options.placeholder ?? "Ask a follow-up",
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { Submitted: ({ value }) => options.onSubmit?.(value) }
  })

export { AgentChat, AgentChatMessage, AgentChatComposer }
