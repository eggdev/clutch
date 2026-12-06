import {
  SCATTER_CHANNELS,
  SCATTER_LAST,
  SCATTER_MONTHS,
  fmtDec,
  fmtUsd,
  resolveScatterChannel,
  scatterCost,
  scatterInTarget,
  scatterPx,
  scatterPy,
} from '@repo/design-system/ui/block-connected-scatter-data';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const BlockConnectedScatterModel = Schema.Struct({
  channel: Schema.String,
  index: Schema.Number,
  playing: Schema.Boolean,
  run: Schema.Number,
});

export type BlockConnectedScatterModelType = typeof BlockConnectedScatterModel.Type;

export const BlockConnectedScatterMessage = UiSchema.TaggedEnum({
  PickedChannel: { value: Schema.String },
  Scrubbed: { index: Schema.Number },
  TogglePlay: {},
  Ticked: { run: Schema.Number },
});

export type BlockConnectedScatterMessageType = typeof BlockConnectedScatterMessage.Type;

const ScatterTick = Command.make(
  'BlockConnectedScatterTick',
  { args: { run: Schema.Number } },
  ({ run }) => Effect.sleep(700).pipe(Effect.as(BlockConnectedScatterMessage.Ticked({ run }))),
);

export const blockConnectedScatterSpec = {
  name: 'BlockConnectedScatter',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockConnectedScatterModel,
  message: BlockConnectedScatterMessage,
} as const;

const definition = Component.define(blockConnectedScatterSpec);

const blockConnectedScatterStateRaw = {
  init: definition.init(() => ({
    channel: 'all',
    index: SCATTER_LAST,
    playing: false,
    run: 0,
  })),
  update: definition.update({
    PickedChannel: ($, { value }) => $.evolve({ channel: value }),
    Scrubbed: ($, { index }) =>
      $.evolve({
        index: Math.min(SCATTER_LAST, Math.max(0, index)),
        playing: false,
        run: $.model.run + 1,
      }),
    TogglePlay: ($) => {
      if ($.model.playing) {
        return $.evolve({ playing: false, run: $.model.run + 1 });
      }
      const run = $.model.run + 1;
      const startIndex = $.model.index >= SCATTER_LAST ? 0 : $.model.index;
      return $.evolve({ playing: true, run, index: startIndex }).run(ScatterTick.make({ run }));
    },
    Ticked: ($, { run }) => {
      if (run !== $.model.run || !$.model.playing) {
        return $.model;
      }
      const next = $.model.index + 1;
      if (next >= SCATTER_LAST) {
        return $.evolve({ index: SCATTER_LAST, playing: false });
      }
      return $.evolve({ index: next }).run(ScatterTick.make({ run }));
    },
  }),
};

export function blockConnectedScatterView(model: BlockConnectedScatterModelType) {
  const id = resolveScatterChannel(model.channel);
  const channel = SCATTER_CHANNELS[id];
  const { rows } = channel;
  const index = Math.min(SCATTER_LAST, Math.max(0, model.index));
  const row = rows[index] ?? rows[0];
  if (row === undefined) {
    throw new Error('Expected at least one scatter row');
  }
  const ok = scatterInTarget(row);
  const points = rows.map((r) => ({ x: scatterPx(scatterCost(r)), y: scatterPy(r.months) }));
  const monthLabel = SCATTER_MONTHS[index] ?? SCATTER_MONTHS[0];
  const description =
    `${monthLabel}, ${channel.label}: ${fmtUsd(scatterCost(row))} to win a clinic, earned back in ${fmtDec(row.months)} months at ${fmtUsd(row.gross)} a month. ` +
    `${ok ? 'In target.' : 'Out of target.'}`;
  return { id, channel, rows, index, row, ok, points, monthLabel, description };
}

type BlockConnectedScatterStateUpdate = Component.Update<
  typeof blockConnectedScatterSpec.model.Type,
  typeof blockConnectedScatterSpec.message.Type,
  never,
  typeof blockConnectedScatterSpec.props.Type
>;

export const blockConnectedScatterState = {
  ...blockConnectedScatterStateRaw,
  update: (
    $: BlockConnectedScatterStateUpdate,
    message: typeof blockConnectedScatterSpec.message.Type,
  ) => blockConnectedScatterStateRaw.update($, message),
};
