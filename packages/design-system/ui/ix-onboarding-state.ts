import { clampOnboardingIndex } from '@repo/design-system/ui/ix-onboarding-options';
import type { OnboardingStepperOptions } from '@repo/design-system/ui/ix-onboarding-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const OnboardingFlowMessage = UiSchema.TaggedEnum({
  Move: { index: Schema.Number, intent: Schema.Literals(['list', 'panel']) },
  Next: {},
  Previous: {},
  Complete: {},
  Reset: {},
  Skip: {},
});

const OnboardingFlowEvents = UiSchema.TaggedEnum({
  ChangedIndex: { index: Schema.Number, direction: Schema.Literals([1, -1]) },
  Completed: {},
  Skipped: {},
});

const OnboardingFlowModel = Schema.Struct({
  index: Schema.Number,
  furthest: Schema.Number,
  complete: Schema.Boolean,
  /** Finish ended the flow, so the completion group takes focus as it mounts. */
  completionRequested: Schema.Boolean,
});

const onboardingInitialState = (index: number, total: number) => ({
  index: Math.max(0, Math.min(Math.max(total - 1, 0), Math.trunc(index))),
  furthest: Math.max(0, Math.min(Math.max(total - 1, 0), Math.trunc(index))),
  complete: false,
  completionRequested: false,
});

export const onboardingSpec = {
  name: 'OnboardingStepper',
  props: Schema.Struct({
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.Number,
    total: Schema.Number,
    complete: Schema.optional(Schema.Boolean),
    incomplete: Schema.Array(Schema.Boolean),
  }),
  model: OnboardingFlowModel,
  message: OnboardingFlowMessage,
  events: OnboardingFlowEvents,
} as const;
type Props = typeof onboardingSpec.props.Type;
type Model = typeof OnboardingFlowModel.Type;
type Update = Component.Update<
  Model,
  typeof OnboardingFlowMessage.Type,
  typeof OnboardingFlowEvents.Type,
  Props
>;
export function onboardingScene(p: Props, m: Model) {
  const index = clampOnboardingIndex(p.index ?? m.index, p.total);
  return {
    index,
    furthest: Math.max(m.furthest, index),
    complete: p.complete ?? m.complete,
    completionRequested: m.completionRequested,
  };
}
export const onboardingBehavior = {
  init: Component.define(onboardingSpec).init(($) =>
    onboardingInitialState($.props.index ?? $.props.defaultIndex, $.props.total),
  ),
  update: ($: Update, msg: typeof OnboardingFlowMessage.Type) => {
    const p = $.props;
    const scene = onboardingScene(p, $.model);
    if (msg._tag === 'Skip') {
      return $.emit(OnboardingFlowEvents.Skipped());
    }
    if (msg._tag === 'Reset') {
      return onboardingInitialState(p.defaultIndex, p.total);
    }
    if (scene.complete || (msg._tag === 'Next' && p.incomplete[scene.index])) {
      return $.model;
    }
    if (msg._tag === 'Complete' || (msg._tag === 'Next' && scene.index === p.total - 1)) {
      return $.evolve({ complete: p.complete ?? true, completionRequested: true }).emit(
        OnboardingFlowEvents.Completed(),
      );
    }
    let target = scene.index - 1;
    if (msg._tag === 'Move') {
      target = msg.intent === 'list' ? Math.min(scene.furthest, msg.index) : msg.index;
    }
    if (msg._tag === 'Next') {
      target = scene.index + 1;
    }
    const index = clampOnboardingIndex(target, p.total);
    if (index === scene.index) {
      return $.model;
    }
    return $.evolve({
      index: p.index === undefined ? index : $.model.index,
      furthest: Math.max(scene.furthest, index),
    }).emit(OnboardingFlowEvents.ChangedIndex({ index, direction: index > scene.index ? 1 : -1 }));
  },
};
export function onboardingBindings<M, C>(o: OnboardingStepperOptions<M, C>) {
  return {
    key: o.key,
    props: {
      index: o.index,
      defaultIndex: o.defaultIndex ?? 0,
      total: o.steps.length,
      complete: o.complete,
      incomplete: o.steps.map((s) => s.complete === false),
    },
    onEmit: {
      ChangedIndex: ({ index, direction }: { index: number; direction: 1 | -1 }) =>
        o.onIndexChange?.(index, direction),
      Completed: () => o.onComplete?.(),
      Skipped: () => o.onSkip?.(),
    },
  };
}
