import {
  LEADS,
  LEAD_RESCORE_MS,
  LEAD_SEND_MS,
  leadOrderFor,
  rescoreParts,
} from '@repo/design-system/ui/block-lead-scoring-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockLeadScoringMessage = UiSchema.TaggedEnum({
  Sort: { by: Schema.Literals(['score', 'newest']) },
  Toggled: { id: Schema.String },
  Rescore: {},
  Stopped: {},
  Send: { id: Schema.String },
  Tick: { n: Schema.Number },
});

const Message = BlockLeadScoringMessage;

export const blockLeadScoringSpec = {
  name: 'DesignSystemBlockLeadScoring',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    sort: Schema.Literals(['score', 'newest']),
    parts: Schema.Array(Schema.Array(Schema.Number)),
    order: Schema.Array(Schema.Number),
    open: Schema.String,
    mode: Schema.Literals(['idle', 'rescoring', 'sending']),
    run: Schema.Number,
    rescores: Schema.Number,
    reached: Schema.Number,
    sending: Schema.String,
    sent: Schema.Array(Schema.String),
  }),
  message: Message,
} as const;

const definition = Component.define(blockLeadScoringSpec);

const blockLeadScoringStateRaw = {
  init: () => {
    const parts: ReadonlyArray<ReadonlyArray<number>> = LEADS.map((l) => [...l.parts]);
    return {
      sort: 'score' as const,
      parts,
      order: leadOrderFor('score', parts),
      open: 'hannah',
      mode: 'idle' as const,
      run: 0,
      rescores: 0,
      reached: 0,
      sending: '',
      sent: [],
    };
  },
  update: definition.update({
    Sort: ($, { by }) => $.evolve({ sort: by, order: leadOrderFor(by, $.model.parts) }),
    Toggled: ($, { id }) => $.evolve({ open: $.model.open === id ? '' : id }),
    Rescore: ($) =>
      $.model.mode === 'idle'
        ? $.evolve({
            mode: 'rescoring',
            run: $.model.run + 1,
            rescores: $.model.rescores + 1,
            reached: 0,
          })
        : $.model,
    Stopped: ($) => {
      if ($.model.mode === 'rescoring') {
        return $.evolve({ mode: 'idle', order: leadOrderFor($.model.sort, $.model.parts) });
      }
      if ($.model.mode === 'sending') {
        return $.evolve({ mode: 'idle', sending: '' });
      }
      return $.model;
    },
    Send: ($, { id }) =>
      $.model.mode !== 'idle' || $.model.sent.includes(id)
        ? $.model
        : $.evolve({ mode: 'sending', sending: id, run: $.model.run + 1 }),
    Tick: ($, { n }) => {
      const m = $.model;
      if (m.mode === 'sending') {
        return $.evolve({ mode: 'idle', sent: [...m.sent, m.sending], sending: '' });
      }
      if (m.mode !== 'rescoring') {
        return m;
      }
      const parts = m.parts.map((p, i) =>
        i === n - 1 ? rescoreParts(p, 1000 * m.rescores + i) : p,
      );
      return n >= LEADS.length
        ? $.evolve({ parts, mode: 'idle', reached: n, order: leadOrderFor(m.sort, parts) })
        : $.evolve({ parts, reached: n });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.mode !== 'idle' &&
      Subscription.make('block-lead-scoring-stream', `${model.mode}-${model.run}`, () => {
        const total = model.mode === 'sending' ? 1 : LEADS.length;
        const ms = model.mode === 'sending' ? LEAD_SEND_MS : LEAD_RESCORE_MS;
        return Stream.tick(`${ms} millis`).pipe(
          Stream.zipWithIndex,
          Stream.take(total),
          Stream.map(([, idx]) => Message.Tick({ n: idx + 1 })),
        );
      }),
  ]),
};

export type BlockLeadScoringModel = typeof blockLeadScoringSpec.model.Type;

type BlockLeadScoringStateUpdate = Component.Update<
  typeof blockLeadScoringSpec.model.Type,
  typeof blockLeadScoringSpec.message.Type,
  never,
  typeof blockLeadScoringSpec.props.Type
>;

export const blockLeadScoringState = {
  ...blockLeadScoringStateRaw,
  update: ($: BlockLeadScoringStateUpdate, message: typeof blockLeadScoringSpec.message.Type) =>
    blockLeadScoringStateRaw.update($, message),
};
