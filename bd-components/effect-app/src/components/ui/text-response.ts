import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import styles from "./text-response.module.css"

// Ported from https://www.aicss.dev/components/text-response
//
// An answer with its state: an "AI-generated" label, prose, and a notice for
// a stopped, failed or refused answer. A complete answer shows rating buttons
// when the caller handles the rating; after one is pressed they give way to a
// thank-you line.

/** Where a model's answer stands. Anything but "complete" says so on screen. */
export type AiResponseStatus = "complete" | "streaming" | "stopped" | "failed" | "refused"

/** What a refusal tells the person: the topic it will not cover, and what they can do instead. */
export interface AiRefusal {
  readonly topic: string
  readonly alternative: string
}

const TextResponseMessage = UiSchema.TaggedEnum({
  Retried: {},
  Rated: { rating: Schema.Literals(["helpful", "not-helpful"]) }
})

const TextResponseEvents = UiSchema.TaggedEnum({
  Retry: {},
  Feedback: { rating: Schema.Literals(["helpful", "not-helpful"]) }
})

export const TextResponseComponent = Html.component({
  name: "TextResponse",
  props: Schema.Struct({
    status: Schema.Literals(["complete", "streaming", "stopped", "failed", "refused"]),
    label: Schema.String,
    refusalTopic: Schema.optional(Schema.String),
    refusalAlternative: Schema.optional(Schema.String),
    hasRefusal: Schema.Boolean,
    hasRetry: Schema.Boolean,
    hasFeedback: Schema.Boolean,
    children: Schema.optional(Schema.Any)
  }),
  model: Schema.Struct({ rated: Schema.NullOr(Schema.Literals(["helpful", "not-helpful"])) }),
  message: TextResponseMessage,
  events: TextResponseEvents
}).make({
  init: () => ({ rated: null }),
  update: {
    Retried: ($) => $.emit(TextResponseEvents.Retry()),
    Rated: ($, { rating }) => $.evolve({ rated: rating }).emit(TextResponseEvents.Feedback({ rating }))
  },
  view: (h, model) => {
    const { status, label, refusalTopic, refusalAlternative, hasRefusal, hasRetry, hasFeedback, children } = h.props
    const refusalHint = hasRefusal ? refusalAlternative : undefined
    return h.div
      .attr("class", styles.response)
      .attr("data-status", status)
      .attr("aria-busy", status === "streaming" ? "true" : undefined)
      .children(
        h.p.attr("class", styles.aiLabel).children(label),
        status === "refused"
          ? h.div
            .key("refused")
            .attr("class", styles.notice)
            .children(
              h.p.children(`I can't help with ${hasRefusal ? refusalTopic : "this request"}.`),
              refusalHint ? h.p.key("hint").attr("class", styles.noticeHint).children(refusalHint) : null
            )
          : h.div
            .key("prose")
            .attr("class", styles.prose)
            .children((children ? (children as (h: unknown) => any)(h) : null) as any),
        status === "stopped"
          ? h.p.key("stopped").attr("class", styles.notice).attr("role", "status").children("Stopped. The answer above is incomplete.")
          : null,
        status === "failed"
          ? h.div
            .key("failed")
            .attr("class", styles.notice)
            .attr("role", "alert")
            .children(
              h.p.children("The answer failed before it finished. Nothing above was changed."),
              hasRetry
                ? h.button
                  .key("retry")
                  .attr("type", "button")
                  .attr("class", styles.action)
                  .on("click", TextResponseMessage.Retried())
                  .children("Try again")
                : null
            )
          : null,
        status === "complete" && hasFeedback
          ? h.div
            .key("feedback")
            .attr("class", styles.feedback)
            .attr("role", "group")
            .attr("aria-label", "Rate this answer")
            .children(
              model.rated
                ? h.p.key("thanks").attr("role", "status").attr("class", styles.noticeHint).children("Thanks. Your rating was sent.")
                : [
                  h.button
                    .key("helpful")
                    .attr("type", "button")
                    .attr("class", styles.action)
                    .on("click", TextResponseMessage.Rated({ rating: "helpful" }))
                    .children("Helpful"),
                  h.button
                    .key("not-helpful")
                    .attr("type", "button")
                    .attr("class", styles.action)
                    .on("click", TextResponseMessage.Rated({ rating: "not-helpful" }))
                    .children("Not helpful")
                ]
            )
          : null
      )
  }
})

export interface TextResponseOptions<M> {
  /** Tells two answers in one view apart. */
  readonly key?: string | undefined
  readonly status?: AiResponseStatus | undefined
  /** The visible marker that a model wrote this. Keep it on every answer. */
  readonly label?: string | undefined
  readonly refusal?: AiRefusal | undefined
  /** The prose. Built with the component's own `h`. */
  readonly children?: ((h: Html.H<never>) => unknown) | undefined
  readonly onRetry?: (() => M | undefined) | undefined
  /** Where a rating goes. Without it no rating buttons show, because a rating must reach someone. */
  readonly onFeedback?: ((rating: "helpful" | "not-helpful") => M | undefined) | undefined
}

const TextResponse = <M>(h: Html.H<M>, options: TextResponseOptions<M> = {}) =>
  TextResponseComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      status: options.status ?? "complete",
      label: options.label ?? "AI-generated",
      hasRefusal: options.refusal !== undefined,
      ...(options.refusal === undefined
        ? {}
        : { refusalTopic: options.refusal.topic, refusalAlternative: options.refusal.alternative }),
      hasRetry: options.onRetry !== undefined,
      hasFeedback: options.onFeedback !== undefined,
      ...(options.children === undefined ? {} : { children: options.children })
    },
    onEmit: {
      Retry: () => options.onRetry?.(),
      Feedback: ({ rating }) => options.onFeedback?.(rating)
    }
  })

export { TextResponse }
