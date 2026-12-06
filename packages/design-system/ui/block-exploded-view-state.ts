import {
  EXPLODED_LAYERS,
  EXPLODED_STEPS,
  explodedClamp,
} from '@repo/design-system/ui/block-exploded-view-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockExplodedViewModel = Schema.Struct({
  step: Schema.Number,
  focus: Schema.Number,
  requestN: Schema.Number,
  requestP: Schema.Number,
  focusToken: Schema.Number,
  focusSelector: Schema.String,
});
export type BlockExplodedViewModel = typeof BlockExplodedViewModel.Type;

export const BlockExplodedViewMessage = UiSchema.TaggedEnum({
  Scrolled: { step: Schema.Number, focus: Schema.Number },
  StepChosen: { step: Schema.Number, focus: Schema.Boolean },
  LayerChosen: { layer: Schema.Number },
  Scrubbed: { p: Schema.Number },
});
export type BlockExplodedViewMessage = typeof BlockExplodedViewMessage.Type;

export const blockExplodedViewSpec = {
  name: 'BlockExplodedView',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockExplodedViewModel,
  message: BlockExplodedViewMessage,
} as const;

const definition = Component.define(blockExplodedViewSpec);

const blockExplodedViewStateRaw = {
  init: definition.init((): BlockExplodedViewModel => ({
    step: 0,
    focus: -1,
    requestN: 0,
    requestP: 0,
    focusToken: 0,
    focusSelector: '',
  })),
  update: definition.update({
    Scrolled: ($, { step, focus }) => $.evolve({ step, focus }),
    StepChosen: ($, { step, focus }) => {
      const target = EXPLODED_STEPS[step] ?? EXPLODED_STEPS[0];
      return $.evolve({
        step,
        requestN: $.model.requestN + 1,
        requestP: target?.at ?? 0,
        ...(focus
          ? { focusToken: $.model.focusToken + 1, focusSelector: `[data-step="${step}"]` }
          : {}),
      });
    },
    LayerChosen: ($, { layer }) => {
      const target = EXPLODED_LAYERS[layer] ?? EXPLODED_LAYERS[0];
      return $.evolve({
        requestN: $.model.requestN + 1,
        requestP: target?.at ?? 0,
      });
    },
    Scrubbed: ($, { p }) => $.evolve({ requestP: explodedClamp(p, 0, 1) }),
  }),
};

type BlockExplodedViewStateUpdate = Component.Update<
  typeof blockExplodedViewSpec.model.Type,
  typeof blockExplodedViewSpec.message.Type,
  never,
  typeof blockExplodedViewSpec.props.Type
>;

export const blockExplodedViewState = {
  ...blockExplodedViewStateRaw,
  update: ($: BlockExplodedViewStateUpdate, message: typeof blockExplodedViewSpec.message.Type) =>
    blockExplodedViewStateRaw.update($, message),
};
