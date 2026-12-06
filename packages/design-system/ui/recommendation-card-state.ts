import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const RecommendationMessage = UiSchema.TaggedEnum({
  Picked: { index: Schema.Number },
  Toggled: {},
  Accepted: { index: Schema.Number },
  Dismissed: { index: Schema.Number },
});
export const RecommendationEvents = UiSchema.TaggedEnum({
  Accept: { index: Schema.Number },
  Dismiss: { index: Schema.Number },
});
const RecommendationPartSchema = Schema.Union([
  Schema.String,
  Schema.Struct({ code: Schema.String }),
]);
const RecommendationOptionSchema = Schema.Struct({
  key: Schema.String,
  body: Schema.Array(RecommendationPartSchema),
  short: Schema.String,
  signal: Schema.Number,
  label: Schema.String,
  cta: Schema.String,
});
export const recommendationCardSpec = {
  name: 'DesignSystemRecommendationCard',
  props: Schema.Struct({
    question: Schema.String,
    options: Schema.Array(RecommendationOptionSchema),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    selected: Schema.Number,
    open: Schema.Boolean,
    accepted: Schema.Boolean,
    dismissed: Schema.Boolean,
  }),
  message: RecommendationMessage,
  events: RecommendationEvents,
} as const;
type Update = Component.Update<
  typeof recommendationCardSpec.model.Type,
  typeof RecommendationMessage.Type,
  typeof RecommendationEvents.Type,
  typeof recommendationCardSpec.props.Type
>;
export const recommendationCardState = {
  init: () => ({ selected: 0, open: false, accepted: false, dismissed: false }),
  update: ($: Update, m: typeof RecommendationMessage.Type) => {
    switch (m._tag) {
      case 'Picked': {
        return $.evolve({ selected: m.index, accepted: false, dismissed: false, open: false });
      }
      case 'Toggled': {
        return $.evolve({ open: !$.model.open });
      }
      case 'Accepted': {
        return $.evolve({ accepted: true, dismissed: false }).emit(
          RecommendationEvents.Accept({ index: m.index }),
        );
      }
      case 'Dismissed': {
        return $.evolve({ dismissed: true, accepted: false, open: false }).emit(
          RecommendationEvents.Dismiss({ index: m.index }),
        );
      }
    }
  },
};

/** The bar tone for a confidence: none, partial or full. */
export const signalTone = (signal: number) => {
  if (signal >= 3) {
    return 'high' as const;
  }
  if (signal >= 1) {
    return 'mid' as const;
  }
  return 'none' as const;
};
/** The confidence as words, for a screen reader. */
export const signalText = (signal: number, label: string) =>
  `${label}, ${Math.min(3, Math.max(0, signal))} of 3 bars`;
