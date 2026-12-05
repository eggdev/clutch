// OnboardingStepper: one token-driven multi-step flow with nine progress
// shapes, compatible label modes, reached-step navigation, and focus handoff.

import { Schema } from "effect"
import { Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { reducedMotion } from "@/lib/motion"
import type { Transition } from "@/lib/motion"
import { FocusListItem, FocusOnMount, presenceMount } from "./_motion-steps"
import type { PresenceReport } from "./_motion-steps"
import { Button } from "./button"
import { OnboardingStepNavigation } from "./ix-onboarding-stepper-navigation"
import { OnboardingProgressIndicator } from "./ix-onboarding-stepper-progress"
import {
  DEFAULT_ONBOARDING_MOTION,
  clampOnboardingIndex,
  getOnboardingTransition,
} from "./ix-onboarding-stepper-types"
import type {
  OnboardingDirection,
  OnboardingLabelMode,
  OnboardingMotion,
  OnboardingProgressStyle,
  OnboardingStepperStep,
} from "./ix-onboarding-stepper-types"

export { DEFAULT_ONBOARDING_MOTION, resolveOnboardingLabelMode } from "./ix-onboarding-stepper-types"
export type {
  OnboardingDirection,
  OnboardingLabelMode,
  OnboardingMotion,
  OnboardingProgressStyle,
  OnboardingStepperStep,
} from "./ix-onboarding-stepper-types"

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const Direction = Schema.Literals([1, -1])
const Intent = Schema.Literals(["list", "panel"])

const StepperMessage = UiSchema.TaggedEnum({
  Went: { target: Schema.Number, intent: Intent },
  PressedKey: { key: Schema.String },
  PressedNext: {},
  PressedSkip: {},
  ExitedPanel: {},
})

export const OnboardingStepperEvents = UiSchema.TaggedEnum({
  ChangedIndex: { index: Schema.Number, direction: Direction },
  Completed: {},
  Skipped: {},
})

const StepMeta = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  title: Schema.String,
  complete: Schema.optional(Schema.Boolean),
})

const handledKeys = new Set(["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"])

/**
 * The stepper's state: the controllable index (`defaultIndex`, or `index`
 * with the `ChangedIndex` event), completion, the furthest step reached, and
 * the panel that is on screen. The next panel mounts only after the last one
 * has left (`AnimatePresence mode="wait"`), and a step change asks for focus:
 * the new panel takes it as it mounts, or the reached-step list takes it.
 */
export const OnboardingStepperState = Html.component({
  name: "OnboardingStepper",
  props: Schema.Struct({
    steps: Schema.Array(StepMeta),
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.optional(Schema.Number),
    complete: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    internalIndex: Schema.Number,
    internalComplete: Schema.Boolean,
    furthest: Schema.Number,
    /** The step whose panel is on screen: behind `current` while it exits. */
    shown: Schema.Number,
    direction: Direction,
    /** No panel has left yet: the first one skips its enter animation. */
    first: Schema.Boolean,
    /** A step change asked for panel focus and no panel has taken it yet. */
    focusPending: Schema.Boolean,
    listSeq: Schema.Number,
    focusPanel: Schema.Boolean,
    completionRequested: Schema.Boolean,
  }),
  message: StepperMessage,
  events: OnboardingStepperEvents,
}).make({
  init: ($) => {
    const total = $.props.steps.length
    const start = clampOnboardingIndex($.props.index ?? $.props.defaultIndex ?? 0, total)
    return {
      internalIndex: clampOnboardingIndex($.props.defaultIndex ?? 0, total),
      internalComplete: false,
      furthest: start,
      shown: start,
      direction: 1 as const,
      first: true,
      focusPending: false,
      listSeq: 0,
      focusPanel: false,
      completionRequested: false,
    }
  },
  update: {
    Went: ($, { target, intent }) => goTo($, target, intent),
    PressedKey: ($, { key }) => {
      const total = $.props.steps.length
      const current = currentOf($)
      const furthest = Math.max($.model.furthest, current)
      let target = current
      if (key === "ArrowRight" || key === "ArrowDown") target = current + 1
      else if (key === "ArrowLeft" || key === "ArrowUp") target = current - 1
      else if (key === "Home") target = 0
      else if (key === "End") target = furthest
      else return $.model
      return goTo($, Math.min(clampOnboardingIndex(target, total), furthest), "list")
    },
    PressedNext: ($) => {
      const current = currentOf($)
      if (current < $.props.steps.length - 1) return goTo($, current + 1, "panel")
      return $.evolve({
        completionRequested: true,
        ...($.props.complete === undefined ? { internalComplete: true } : {}),
      }).emit(OnboardingStepperEvents.Completed())
    },
    PressedSkip: ($) => $.emit(OnboardingStepperEvents.Skipped()),
    ExitedPanel: ($) => {
      const current = currentOf($)
      if (current === $.model.shown) return $.model
      return $.evolve({
        shown: current,
        direction: current > $.model.shown ? (1 as const) : (-1 as const),
        first: false,
        focusPanel: $.model.focusPending,
        focusPending: false,
      })
    },
  },
  parts: (p, model) => {
    const steps = p.props.steps
    const total = steps.length
    const current = clampOnboardingIndex(p.props.index ?? model.internalIndex, total)
    const shown = clampOnboardingIndex(model.shown, total)
    const furthest = Math.min(Math.max(model.furthest, current), Math.max(total - 1, 0))
    const isComplete = p.props.complete ?? model.internalComplete
    const present = shown === current
    const direction: OnboardingDirection = present ? model.direction : current > shown ? 1 : -1

    return {
      current,
      shown,
      furthest,
      isComplete,
      present,
      direction,
      completionRequested: model.completionRequested,
      /** The list part: hands focus to the current reached-step button after a list move. */
      list: p.part("ol", (b) => b.onMount(FocusListItem({ seq: model.listSeq, index: current }))),
      /** A reached-step button: select on click, arrow keys, Home and End. */
      stepButton: p.part("button", (b, stepIndex: number) =>
        b
          .on("click", StepperMessage.Went({ target: stepIndex, intent: "list" }))
          .on("keydown", ({ key }) => (handledKeys.has(key) ? StepperMessage.PressedKey({ key }) : undefined), {
            preventDefault: true,
          })),
      back: p.part("button", (b) => b.on("click", StepperMessage.Went({ target: current - 1, intent: "panel" }))),
      next: p.part("button", (b) => b.on("click", StepperMessage.PressedNext())),
      skip: p.part("button", (b) => b.on("click", StepperMessage.PressedSkip())),
      /** The panel: enters, exits (`mode="wait"`), and takes focus when a step change asked. */
      panel: p.part((b, spec: { readonly enter: object; readonly exit: object; readonly transition: Transition; readonly exitTransition: Transition }) =>
        b.onMount(
          presenceMount(present, {
            initial: spec.enter as Record<string, unknown>,
            animate: { opacity: 1, x: 0 },
            exit: spec.exit as Record<string, unknown>,
            transition: spec.transition,
            exitTransition: spec.exitTransition,
            skipInitial: model.first,
            focus: model.focusPanel,
          }).pipe(
            Mount.map((report: PresenceReport) =>
              report._tag === "Exited" ? StepperMessage.ExitedPanel() : Component.noop
            ),
          ),
        )),
      /** The completion group takes focus when the flow finished by Finish. */
      completion: p.part((b) => b.onMount(FocusOnMount({ focus: model.completionRequested }))),
    }
  },
})

const currentOf = ($: { readonly model: { readonly internalIndex: number }; readonly props: { readonly index?: number | undefined; readonly steps: ReadonlyArray<unknown> } }) =>
  clampOnboardingIndex($.props.index ?? $.model.internalIndex, $.props.steps.length)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const goTo = ($: any, target: number, intent: "list" | "panel") => {
  const total = $.props.steps.length
  const current = currentOf($)
  const next = clampOnboardingIndex(target, total)
  if (next === current) return $.model
  const direction: OnboardingDirection = next > current ? 1 : -1
  return $
    .evolve({
      ...($.props.index === undefined ? { internalIndex: next } : {}),
      furthest: Math.max($.model.furthest, current, next),
      focusPending: $.model.focusPending || intent === "panel",
      listSeq: intent === "list" ? $.model.listSeq + 1 : $.model.listSeq,
    })
    .emit(OnboardingStepperEvents.ChangedIndex({ index: next, direction }))
}

// -----------------------------------------------------------------------------
// Styled
// -----------------------------------------------------------------------------

export interface OnboardingStepperOptions<M, C> {
  /** Tells two steppers in one view apart. */
  readonly key?: string | undefined
  readonly steps: ReadonlyArray<OnboardingStepperStep<C>>
  readonly index?: number | undefined
  readonly defaultIndex?: number | undefined
  readonly onIndexChange?: ((index: number, direction: OnboardingDirection) => M | undefined) | undefined
  readonly complete?: boolean | undefined
  readonly completion?: C | undefined
  readonly onComplete?: (() => M | undefined) | undefined
  /** The skip button shows only when this is set. */
  readonly onSkip?: (() => M | undefined) | undefined
  readonly progressStyle?: OnboardingProgressStyle | undefined
  readonly labelMode?: OnboardingLabelMode | undefined
  readonly motionConfig?: Partial<OnboardingMotion> | undefined
  readonly progressLabel?: string | undefined
  readonly backLabel?: string | undefined
  readonly nextLabel?: string | undefined
  readonly finishLabel?: string | undefined
  readonly skipLabel?: string | undefined
  readonly className?: string | undefined
}

/** Renders a reusable onboarding flow using the active design-system tokens. */
export const OnboardingStepper = <M, C extends View.Content<M, any>>(
  h: Html.H<M>,
  {
    key,
    steps,
    index,
    defaultIndex = 0,
    onIndexChange,
    complete,
    completion,
    onComplete,
    onSkip,
    progressStyle = "segments",
    labelMode = "all",
    motionConfig,
    progressLabel = "Onboarding progress",
    backLabel = "Previous step",
    nextLabel = "Next step",
    finishLabel = "Finish",
    skipLabel = "Skip for now",
    className = "",
  }: OnboardingStepperOptions<M, C>,
) => {
  const reduced = reducedMotion()
  const config = { ...DEFAULT_ONBOARDING_MOTION, ...motionConfig }
  const transition = getOnboardingTransition(reduced, config)

  return OnboardingStepperState(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      steps: steps.map((step) => ({
        id: step.id,
        label: step.label,
        title: step.title,
        ...(step.complete === undefined ? {} : { complete: step.complete }),
      })),
      ...(index === undefined ? {} : { index }),
      defaultIndex,
      ...(complete === undefined ? {} : { complete }),
    },
    onEmit: {
      ChangedIndex: ({ index, direction }) => onIndexChange?.(index, direction),
      Completed: () => onComplete?.(),
      Skipped: () => onSkip?.(),
    },
    view: (stepper) => {
      const { current, shown, furthest, isComplete, direction } = stepper
      const step = steps[current]
      const shownStep = steps[shown]
      if (step === undefined || shownStep === undefined) return h.div
      const lastStep = current === steps.length - 1

      const enter = reduced ? { opacity: 1 } : { opacity: 0, x: direction * config.offset }
      const exit = reduced ? { opacity: 1 } : { opacity: 0, x: direction * -config.offset }
      const exitTransition: Transition = reduced ? transition : { duration: config.exitDuration, ease: "easeIn" }

      return h.section
        .attr(
          "class",
          `w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm ${className}`,
        )
        .children(
          h.p
            .attr("aria-live", "polite")
            .class("sr-only")
            .children(isComplete ? "Onboarding complete" : `Step ${current + 1} of ${steps.length}: ${step.title}`),
          isComplete
            ? stepper
              .completion(
                h.div
                  .key("completion")
                  .attr("tabindex", "-1")
                  .attr("role", "group")
                  .attr("aria-label", "Onboarding complete")
                  .class("p-8 text-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"),
              )
              .children(
                completion ??
                  [
                    h.h2.class("text-lg font-semibold text-foreground").children("Onboarding complete"),
                    h.p.class("mt-2 text-sm text-muted-foreground").children("Your choices are ready to use."),
                  ],
              )
            : h.div.key("flow").children(
              h.div.class("border-b border-border p-5").children(
                OnboardingStepNavigation(h, {
                  steps,
                  index: current,
                  furthest,
                  label: progressLabel,
                  decorate: (button, stepIndex) => stepper.stepButton(button, stepIndex),
                  list: (ol) => stepper.list(ol),
                }),
                OnboardingProgressIndicator(h, {
                  style: progressStyle,
                  steps,
                  index: current,
                  labelMode,
                  transition,
                }),
              ),
              h.div.class("p-5").children(
                stepper
                  .panel(
                    h.div
                      .key(shownStep.id)
                      .attr("data-step", shownStep.id)
                      .attr("tabindex", "-1")
                      .attr("role", "group")
                      .attr("aria-label", shownStep.title)
                      .class("outline-none focus-visible:ring-2 focus-visible:ring-ring"),
                    { enter, exit, transition, exitTransition },
                  )
                  .children(
                    h.h2
                      .class("text-lg font-semibold tracking-tight text-foreground")
                      .children(shownStep.title),
                    shownStep.description
                      ? h.p.class("mt-2 text-sm leading-relaxed text-muted-foreground").children(shownStep.description)
                      : null,
                    shownStep.content ? h.div.class("mt-5").children(shownStep.content) : null,
                  ),
              ),
              h.div.class("flex items-center gap-3 border-t border-border p-4").children(
                onSkip
                  ? stepper
                    .skip(
                      Button(h, {
                        className:
                          "min-h-11 bg-transparent px-3 text-sm font-medium text-muted-foreground shadow-none hover:bg-muted/50 hover:text-foreground",
                      }).key("skip"),
                    )
                    .children(skipLabel)
                  : null,
                current > 0
                  ? stepper
                    .back(
                      Button(h, {
                        className:
                          "min-h-11 border border-border bg-background px-4 text-sm font-medium text-foreground shadow-none hover:bg-muted",
                      }).key("back"),
                    )
                    .children(backLabel)
                  : null,
                stepper
                  .next(
                    Button(h, {
                      disabled: step.complete === false,
                      className:
                        "ml-auto min-h-11 bg-primary px-4 text-sm font-medium text-primary-foreground",
                    }).key("next"),
                  )
                  .children(lastStep ? finishLabel : nextLabel),
              ),
            ),
        )
    },
  })
}
