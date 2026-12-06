import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockKpiDrilldownMessage = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  ToggledBefore: { on: Schema.Boolean },
  Opened: { index: Schema.Number },
  Closed: {},
});

const Message = BlockKpiDrilldownMessage;

export const blockKpiDrilldownSpec = {
  name: 'DesignSystemBlockKpiDrilldown',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    range: Schema.String,
    before: Schema.Boolean,
    open: Schema.NullOr(Schema.Number),
  }),
  message: Message,
} as const;

const definition = Component.define(blockKpiDrilldownSpec);

const blockKpiDrilldownStateRaw = {
  init: () => ({ range: '30', before: true, open: null }),
  update: definition.update({
    PickedRange: ($, { range }) => $.evolve({ range }),
    ToggledBefore: ($, { on }) => $.evolve({ before: on }),
    Opened: ($, { index }) => $.evolve({ open: index }),
    Closed: ($) => $.evolve({ open: null }),
  }),
};

export type BlockKpiDrilldownModel = typeof blockKpiDrilldownSpec.model.Type;

type BlockKpiDrilldownStateUpdate = Component.Update<
  typeof blockKpiDrilldownSpec.model.Type,
  typeof blockKpiDrilldownSpec.message.Type,
  never,
  typeof blockKpiDrilldownSpec.props.Type
>;

export const blockKpiDrilldownState = {
  ...blockKpiDrilldownStateRaw,
  update: ($: BlockKpiDrilldownStateUpdate, message: typeof blockKpiDrilldownSpec.message.Type) =>
    blockKpiDrilldownStateRaw.update($, message),
};
