import { COPIED_TICKS, SAMPLE_CODE } from '@repo/design-system/ui/block-two-factor-setup-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockTwoFactorSetupMessage = UiSchema.TaggedEnum({
  Continued: {},
  CodeEdited: { value: Schema.String },
  Verified: { value: Schema.NullOr(Schema.String) },
  WentBack: {},
  CopiedKey: {},
  CopiedCodes: {},
  Downloaded: {},
  Saved: { on: Schema.Boolean },
  TurnedOn: {},
  Ticked: {},
  Restarted: {},
});

export const blockTwoFactorSetupSpec = {
  name: 'DesignSystemBlockTwoFactorSetup',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    step: Schema.Number,
    code: Schema.String,
    error: Schema.NullOr(Schema.String),
    keyLeft: Schema.Number,
    keySeq: Schema.Number,
    codesLeft: Schema.Number,
    codesSeq: Schema.Number,
    downloadSeq: Schema.Number,
    saved: Schema.Boolean,
    focusSeq: Schema.Number,
  }),
  message: BlockTwoFactorSetupMessage,
} as const;

const definition = Component.define(blockTwoFactorSetupSpec);
const Message = BlockTwoFactorSetupMessage;

const state = {
  init: definition.init(() => ({
    step: 0,
    code: '',
    error: null,
    keyLeft: 0,
    keySeq: 0,
    codesLeft: 0,
    codesSeq: 0,
    downloadSeq: 0,
    saved: false,
    focusSeq: 0,
  })),
  update: definition.update({
    Continued: ($) => $.evolve({ step: 1, error: null }),
    CodeEdited: ($, { value }) => $.evolve({ code: value, error: null }),
    Verified: ($, { value }) => {
      const code = value ?? $.model.code;
      if (code.length < 6) {
        return $.evolve({ error: 'Enter all six digits.' });
      }
      if (code !== SAMPLE_CODE) {
        return $.evolve({
          error: 'That code did not match. Codes change every 30 seconds, so use the newest one.',
        });
      }
      return $.evolve({ code, step: 2, error: null, focusSeq: $.model.focusSeq + 1 });
    },
    WentBack: ($) =>
      $.evolve({
        step: Math.max(0, $.model.step - 1),
        error: null,
        focusSeq: $.model.focusSeq + 1,
      }),
    CopiedKey: ($) => $.evolve({ keyLeft: COPIED_TICKS, keySeq: $.model.keySeq + 1 }),
    CopiedCodes: ($) => $.evolve({ codesLeft: COPIED_TICKS, codesSeq: $.model.codesSeq + 1 }),
    Downloaded: ($) => $.evolve({ downloadSeq: $.model.downloadSeq + 1 }),
    Saved: ($, { on }) => $.evolve({ saved: on }),
    TurnedOn: ($) =>
      $.model.saved ? $.evolve({ step: 3, focusSeq: $.model.focusSeq + 1 }) : $.model,
    Ticked: ($) =>
      $.evolve({
        keyLeft: Math.max(0, $.model.keyLeft - 1),
        codesLeft: Math.max(0, $.model.codesLeft - 1),
      }),
    Restarted: ($) =>
      $.evolve({
        step: 0,
        code: '',
        error: null,
        keyLeft: 0,
        codesLeft: 0,
        saved: false,
        focusSeq: $.model.focusSeq + 1,
      }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    (model.keyLeft > 0 || model.codesLeft > 0) &&
      Subscription.make('block-two-factor-setup-tick', true, () =>
        Stream.tick('1000 millis').pipe(Stream.as(Message.Ticked())),
      ),
  ]),
};

type Model = typeof blockTwoFactorSetupSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockTwoFactorSetupSpec.props.Type
>;

const blockTwoFactorSetupStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockTwoFactorSetupStateUpdate = Component.Update<
  typeof blockTwoFactorSetupSpec.model.Type,
  typeof blockTwoFactorSetupSpec.message.Type,
  never,
  typeof blockTwoFactorSetupSpec.props.Type
>;

export const blockTwoFactorSetupState = {
  ...blockTwoFactorSetupStateRaw,
  update: (
    $: BlockTwoFactorSetupStateUpdate,
    message: typeof blockTwoFactorSetupSpec.message.Type,
  ) => blockTwoFactorSetupStateRaw.update($, message),
};
