import {
  REPLAY_LAST,
  REPLAY_MOMENTS,
  REPLAY_MOMENT_AT,
  REPLAY_TODAY,
  REPLAY_TYPICAL,
  hhmm,
} from '@repo/design-system/ui/block-line-replay-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockLineReplayMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Tick: {},
  Seeked: { to: Schema.Number },
  Sped: { speed: Schema.String },
  Jumped: { index: Schema.Number },
});

const Message = BlockLineReplayMessage;

export const blockLineReplaySpec = {
  name: 'DesignSystemBlockLineReplay',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    step: Schema.Number,
    playing: Schema.Boolean,
    speed: Schema.String,
  }),
  message: Message,
} as const;

const definition = Component.define(blockLineReplaySpec);

const blockLineReplayStateRaw = {
  init: () => ({ step: 0, playing: false, speed: '1' }),
  update: definition.update({
    Toggled: ($) =>
      $.model.playing
        ? $.evolve({ playing: false })
        : $.evolve({ playing: true, step: $.model.step >= REPLAY_LAST ? 0 : $.model.step }),
    Tick: ($) => {
      if (!$.model.playing) {
        return $.model;
      }
      const step = Math.min(REPLAY_LAST, $.model.step + 1);
      return $.evolve({ step, playing: step < REPLAY_LAST && !REPLAY_MOMENT_AT.has(step) });
    },
    Seeked: ($, { to }) =>
      $.evolve({ step: Math.min(REPLAY_LAST, Math.max(0, Math.round(to))), playing: false }),
    Sped: ($, { speed }) => $.evolve({ speed }),
    Jumped: ($, { index }) => {
      const target = REPLAY_MOMENTS[index];
      return target === undefined ? $.model : $.evolve({ step: target.step, playing: false });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.playing &&
      Subscription.make('block-line-replay-clock', `tick-${model.speed}`, () =>
        Stream.tick(
          `${Math.max(20, Math.round(100 / Math.max(1, Number(model.speed))))} millis`,
        ).pipe(Stream.as(Message.Tick())),
      ),
  ]),
};

export type BlockLineReplayModel = typeof blockLineReplaySpec.model.Type;

export function blockLineReplayView(model: BlockLineReplayModel) {
  const { step } = model;
  const now = REPLAY_TODAY[step] ?? 0;
  const base = REPLAY_TYPICAL[step] ?? 1;
  const against = ((now - base) / base) * 100;
  let peak = 0;
  for (let i = 1; i <= step; i++) {
    if ((REPLAY_TODAY[i] ?? 0) > (REPLAY_TODAY[peak] ?? 0)) {
      peak = i;
    }
  }
  const reached = REPLAY_MOMENTS.map((m) => m.step <= step);
  const current = REPLAY_MOMENTS.findIndex((m) => m.step === step);
  const currentMoment = current === -1 ? undefined : REPLAY_MOMENTS[current];
  let status = `${hhmm(step)}, ${now} on the page against ${base} on a typical day.`;
  if (model.playing) {
    status = 'Playing';
  } else if (currentMoment !== undefined) {
    status = `Stopped at ${hhmm(step)}, ${currentMoment.title}. ${now} on the page against ${base} on a typical day.`;
  }

  return {
    step,
    now,
    base,
    against,
    peak,
    peakVal: REPLAY_TODAY[peak] ?? 0,
    reached,
    current,
    status,
  };
}

type BlockLineReplayStateUpdate = Component.Update<
  typeof blockLineReplaySpec.model.Type,
  typeof blockLineReplaySpec.message.Type,
  never,
  typeof blockLineReplaySpec.props.Type
>;

export const blockLineReplayState = {
  ...blockLineReplayStateRaw,
  update: ($: BlockLineReplayStateUpdate, message: typeof blockLineReplaySpec.message.Type) =>
    blockLineReplayStateRaw.update($, message),
};
