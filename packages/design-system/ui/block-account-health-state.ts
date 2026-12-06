import { SUMMARIES } from '@repo/design-system/ui/block-account-health-data';
import type { Period } from '@repo/design-system/ui/block-account-health-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

/** How long a new summary takes to write. */
export const WRITE_MS = 1100;

export const BlockAccountHealthMessage = UiSchema.TaggedEnum({
  ChangedPeriod: { value: Schema.String },
  Rewrite: {},
  Rewritten: { run: Schema.Number },
  AddedTask: {},
});

export const blockAccountHealthSpec = {
  name: 'DesignSystemBlockAccountHealth',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    period: Schema.String,
    summary: Schema.Number,
    writing: Schema.Boolean,
    run: Schema.Number,
    added: Schema.Boolean,
  }),
  message: BlockAccountHealthMessage,
} as const;

const definition = Component.define(blockAccountHealthSpec);
const Message = BlockAccountHealthMessage;

const state = {
  init: definition.init(() => ({
    period: '30',
    summary: 0,
    writing: false,
    run: 0,
    added: false,
  })),
  update: definition.update({
    ChangedPeriod: ($, { value }) => $.evolve({ period: value === '90' ? '90' : '30' }),
    Rewrite: ($) => ($.model.writing ? $.model : $.evolve({ writing: true, run: $.model.run + 1 })),
    // A summary that finishes after a newer request began is dropped.
    Rewritten: ($, { run }) =>
      run === $.model.run
        ? $.evolve({ writing: false, summary: ($.model.summary + 1) % SUMMARIES.length })
        : $.model,
    AddedTask: ($) => $.evolve({ added: true }),
  }),
  /** Writing takes a moment, then the next summary lands. */
  subscriptions: definition.subscriptions(({ model }) => [
    model.writing &&
      Subscription.make('block-account-health-write', model.run, (run) =>
        Stream.fromEffect(Effect.sleep(`${WRITE_MS} millis`)).pipe(
          Stream.as(Message.Rewritten({ run })),
        ),
      ),
  ]),
};

type Model = typeof blockAccountHealthSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockAccountHealthSpec.props.Type
>;
const blockAccountHealthStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a view draws from the model: the period, the summary and whether one is being written. */
export function blockAccountHealthView(model: Model) {
  const period: Period = model.period === '90' ? '90' : '30';
  return {
    period,
    summary: SUMMARIES[model.summary] ?? SUMMARIES[0] ?? '',
    writing: model.writing,
    added: model.added,
  };
}

type BlockAccountHealthStateUpdate = Component.Update<
  typeof blockAccountHealthSpec.model.Type,
  typeof blockAccountHealthSpec.message.Type,
  never,
  typeof blockAccountHealthSpec.props.Type
>;

export const blockAccountHealthState = {
  ...blockAccountHealthStateRaw,
  update: ($: BlockAccountHealthStateUpdate, message: typeof blockAccountHealthSpec.message.Type) =>
    blockAccountHealthStateRaw.update($, message),
};
