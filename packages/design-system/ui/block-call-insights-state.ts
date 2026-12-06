import { beatSubscription } from '@repo/design-system/ui/agent-kit';
import {
  INITIAL_MOMENT,
  MOMENTS,
  STEPS,
  SUMMARY_TOKENS,
  lengthOf,
  momentAt,
  riskFor,
} from '@repo/design-system/ui/block-call-insights-data';
import {
  defaultCallBeatMs,
  defaultCallWriteMs,
} from '@repo/design-system/ui/block-call-insights-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const CallMessage = UiSchema.TaggedEnum({
  Pick: { index: Schema.Number },
  Step: { delta: Schema.Number },
  Toggle: { index: Schema.Number },
  Play: {},
  Pause: {},
  Beat: {},
  Regenerate: {},
  Stopped: {},
  Wrote: {},
});

const Message = CallMessage;

export const callSpec = {
  name: 'DesignSystemBlockCallInsights',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    beatMs: Schema.optional(Schema.Number),
    writeMs: Schema.optional(Schema.Number),
    reducedMotion: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    moment: Schema.Number,
    /** Counts moves between moments, so focus follows a key press. */
    focusSeq: Schema.Number,
    playing: Schema.Boolean,
    /** Playback position in tenths of a second. */
    pos: Schema.Number,
    done: Schema.Array(Schema.Boolean),
    /** The summary is being written, a word at a time. */
    writing: Schema.Boolean,
    written: Schema.Number,
    writeRun: Schema.Number,
  }),
  message: Message,
} as const;

export type CallModel = typeof callSpec.model.Type;
type Update = Component.Update<CallModel, typeof Message.Type, never, typeof callSpec.props.Type>;

const definition = Component.define(callSpec);

const lastMoment = MOMENTS.length - 1;
const endOf = (moment: number) => lengthOf(momentAt(moment)) * 10;
const moveTo = ($: Update, moment: number) =>
  $.evolve({
    moment,
    playing: false,
    pos: 0,
    focusSeq: $.model.focusSeq + 1,
  });

const state = {
  init: definition.init(() => ({
    moment: INITIAL_MOMENT,
    focusSeq: 0,
    playing: false,
    pos: 0,
    done: STEPS.map(() => false),
    writing: false,
    written: SUMMARY_TOKENS.length,
    writeRun: 0,
  })),
  update: definition.update({
    Pick: ($, { index }) => moveTo($, Math.max(0, Math.min(lastMoment, index))),
    Step: ($, { delta }) =>
      moveTo($, ((($.model.moment + delta) % MOMENTS.length) + MOMENTS.length) % MOMENTS.length),
    Toggle: ($, { index }) =>
      $.evolve({ done: $.model.done.map((d, i) => (i === index ? !d : d)) }),
    Play: ($) =>
      $.evolve({
        playing: true,
        pos: $.model.pos >= endOf($.model.moment) ? 0 : $.model.pos,
      }),
    Pause: ($) => $.evolve({ playing: false }),
    Beat: ($) => {
      if (!$.model.playing) {
        return $.model;
      }
      const end = endOf($.model.moment);
      const pos = $.model.pos + 1;
      return pos >= end ? $.evolve({ pos: end, playing: false }) : $.evolve({ pos });
    },
    Regenerate: ($) =>
      $.model.writing
        ? $.model
        : $.evolve({ writing: true, written: 0, writeRun: $.model.writeRun + 1 }),
    Stopped: ($) => {
      if ($.model.writing) {
        return $.evolve({ writing: false });
      }
      return $.model.playing ? $.evolve({ playing: false }) : $.model;
    },
    Wrote: ($) => {
      if (!$.model.writing) {
        return $.model;
      }
      const next = $.props.reducedMotion === true ? SUMMARY_TOKENS.length : $.model.written + 1;
      return next >= SUMMARY_TOKENS.length
        ? $.evolve({ written: SUMMARY_TOKENS.length, writing: false })
        : $.evolve({ written: next });
    },
  }),
  /** A tenth of a second at a time while a quote plays, and a word at a time while the summary is written. Each restarts at every step and stops at once on Pause, Stop or Escape. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    beatSubscription(
      'call-insights-beat',
      model.playing,
      [model.moment, model.pos],
      props.beatMs ?? defaultCallBeatMs,
      Message.Beat(),
    ),
    beatSubscription(
      'call-insights-write',
      model.writing,
      [model.writeRun, model.written],
      props.writeMs ?? defaultCallWriteMs,
      Message.Wrote(),
    ),
  ]),
};

export const callState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a view draws from the model. */
export function callView(model: CallModel) {
  const moment = momentAt(model.moment);
  const length = lengthOf(moment);
  const open = model.done.filter((d) => !d).length;
  return {
    moment,
    length,
    seconds: Math.floor(model.pos / 10),
    progress: Math.min(1, model.pos / (length * 10)),
    risk: riskFor(open),
    /** Playing or writing: Escape stops it. */
    going: model.playing || model.writing,
  };
}
