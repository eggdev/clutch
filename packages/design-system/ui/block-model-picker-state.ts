import {
  contextText,
  dollars,
  pickerModelOf,
} from '@repo/design-system/ui/block-model-picker-data';
import { effortOf } from '@repo/design-system/ui/block-reply-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockModelPickerMessage = UiSchema.TaggedEnum({
  Opened: { open: Schema.Boolean },
  PickedModel: { id: Schema.String },
  PickedEffort: { id: Schema.String },
});

export const blockModelPickerSpec = {
  name: 'DesignSystemBlockModelPicker',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    open: Schema.Boolean,
    modelId: Schema.String,
    effort: Schema.String,
  }),
  message: BlockModelPickerMessage,
} as const;

const definition = Component.define(blockModelPickerSpec);
const Message = BlockModelPickerMessage;

const state = {
  init: definition.init(() => ({
    open: false,
    modelId: 'juniper-3',
    effort: 'medium',
  })),
  update: definition.update({
    Opened: ($, { open }) => $.evolve({ open }),
    // Picking a model closes the list; picking an effort leaves it open.
    PickedModel: ($, { id }) => $.evolve({ modelId: id, open: false }),
    PickedEffort: ($, { id }) => $.evolve({ effort: id }),
  }),
};

type Model = typeof blockModelPickerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockModelPickerSpec.props.Type
>;

const blockModelPickerStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export type PickerStat = {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly sub: string;
};

/** Derived view model for `BlockModelPicker`, shared by web and native. */
export function blockModelPickerView(model: Model) {
  const mdl = pickerModelOf(model.modelId);
  const eff = effortOf(model.effort);
  const stats: ReadonlyArray<PickerStat> = [
    { key: 'context', label: 'Context', value: contextText(mdl.context), sub: 'tokens' },
    { key: 'input', label: 'Input', value: dollars(mdl.input), sub: 'per million tokens' },
    { key: 'output', label: 'Output', value: dollars(mdl.output), sub: 'per million tokens' },
    { key: 'effort', label: 'Effort', value: eff.label, sub: eff.note },
  ];
  const announcement = `${mdl.name}, ${eff.label} effort. Context ${contextText(mdl.context)} tokens. Input ${dollars(mdl.input)} and output ${dollars(mdl.output)} per million tokens.`;
  return { mdl, eff, stats, announcement };
}

type BlockModelPickerStateUpdate = Component.Update<
  typeof blockModelPickerSpec.model.Type,
  typeof blockModelPickerSpec.message.Type,
  never,
  typeof blockModelPickerSpec.props.Type
>;

export const blockModelPickerState = {
  ...blockModelPickerStateRaw,
  update: ($: BlockModelPickerStateUpdate, message: typeof blockModelPickerSpec.message.Type) =>
    blockModelPickerStateRaw.update($, message),
};
