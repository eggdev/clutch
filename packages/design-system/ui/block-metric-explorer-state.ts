import {
  METRIC_WEEKS,
  evenTicks,
  fitDomain,
  metricById,
  pctChange,
  weekStart,
} from '@repo/design-system/ui/block-metric-explorer-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockMetricExplorerMessage = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  PickedMetric: { metric: Schema.String },
  Hovered: { index: Schema.Number },
  Activated: { index: Schema.Number },
  Unpinned: {},
  MeasuredChart: { width: Schema.Number },
});

const Message = BlockMetricExplorerMessage;

export const blockMetricExplorerSpec = {
  name: 'BlockMetricExplorer',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    range: Schema.String,
    metric: Schema.String,
    pinned: Schema.Number,
    hovered: Schema.Number,
    chartWidth: Schema.Number,
  }),
  message: Message,
} as const;

const definition = Component.define(blockMetricExplorerSpec);

const blockMetricExplorerStateRaw = {
  init: () => ({
    range: '26',
    metric: 'bookings',
    pinned: -1,
    hovered: -1,
    chartWidth: 320,
  }),
  update: definition.update({
    PickedRange: ($, { range }) => $.evolve({ range, hovered: -1 }),
    PickedMetric: ($, { metric }) => $.evolve({ metric, hovered: -1 }),
    Hovered: ($, { index }) => {
      const count = Number($.model.range);
      return $.evolve({ hovered: index < 0 ? -1 : index + (METRIC_WEEKS - count) });
    },
    Activated: ($, { index }) => {
      const abs = index + (METRIC_WEEKS - Number($.model.range));
      return $.evolve({ pinned: $.model.pinned === abs ? -1 : abs });
    },
    Unpinned: ($) => $.evolve({ pinned: -1 }),
    MeasuredChart: ($, { width }) =>
      width > 0 && Math.abs(width - $.model.chartWidth) >= 2
        ? $.evolve({ chartWidth: width })
        : $.model,
  }),
};

export type BlockMetricExplorerModel = typeof blockMetricExplorerSpec.model.Type;

export function blockMetricExplorerView(model: BlockMetricExplorerModel) {
  const count = Number(model.range);
  const offset = METRIC_WEEKS - count;
  const metric = metricById(model.metric);
  const window = metric.values.slice(offset);
  const dates = window.map((_, i) => weekStart(offset + i));
  const lo = Math.min(...window);
  const hi = Math.max(...window);
  const fit = fitDomain(lo, hi);
  const ticks = evenTicks(lo, hi, 4);
  const last = count - 1;
  const mid = Math.floor(last / 2);

  const pin = model.pinned >= offset ? model.pinned - offset : null;
  const pinValue = pin === null ? null : (window[pin] ?? null);
  const shown = model.hovered >= offset ? model.hovered - offset : last;
  const shownValue = window[shown] ?? 0;
  const diff = pinValue === null ? null : shownValue - pinValue;
  let good = true;
  if (diff !== null) {
    good = metric.goodWhenUp ? diff >= 0 : diff <= 0;
  }
  const pct = pinValue === null ? 0 : pctChange(shownValue, pinValue);

  return {
    count,
    offset,
    metric,
    window,
    dates,
    fit,
    ticks,
    last,
    mid,
    pin,
    pinValue,
    shown,
    shownValue,
    diff,
    good,
    pct,
    hasHover: model.hovered >= offset,
  };
}

type BlockMetricExplorerStateUpdate = Component.Update<
  typeof blockMetricExplorerSpec.model.Type,
  typeof blockMetricExplorerSpec.message.Type,
  never,
  typeof blockMetricExplorerSpec.props.Type
>;

export const blockMetricExplorerState = {
  ...blockMetricExplorerStateRaw,
  update: (
    $: BlockMetricExplorerStateUpdate,
    message: typeof blockMetricExplorerSpec.message.Type,
  ) => blockMetricExplorerStateRaw.update($, message),
};
