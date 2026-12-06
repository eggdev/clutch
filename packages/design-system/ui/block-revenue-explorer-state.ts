import {
  MIN_LEN,
  MONTHS,
  RANGES,
  added,
  clamp,
  lost,
  monthDate,
  upgrades,
  windowStats,
} from '@repo/design-system/ui/block-revenue-explorer-data';
import type { FlowRow, SeriesId } from '@repo/design-system/ui/block-revenue-explorer-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockRevenueExplorerMessage = UiSchema.TaggedEnum({
  PickedRange: { months: Schema.Number },
  ToggledSeries: { id: Schema.String },
  ToggledEarlier: { on: Schema.Boolean },
  SetWindow: { start: Schema.Number, end: Schema.Number },
  Nudged: { part: Schema.String, delta: Schema.Number },
  Hovered: { index: Schema.Number },
  Ignored: {},
});

export const nudgeWindow = (s: number, e: number, part: string, delta: number) => {
  const len = e - s;
  if (part === 'start') {
    return { start: clamp(s + delta, 0, e - (MIN_LEN - 1)), end: e };
  }
  if (part === 'end') {
    return { start: s, end: clamp(e + delta, s + (MIN_LEN - 1), MONTHS - 1) };
  }
  const start = clamp(s + delta, 0, MONTHS - 1 - len);
  return { start, end: start + len };
};

export const blockRevenueExplorerSpec = {
  name: 'DesignSystemBlockRevenueExplorer',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    start: Schema.Number,
    end: Schema.Number,
    hidden: Schema.Array(Schema.String),
    earlier: Schema.Boolean,
    hoverIndex: Schema.Number,
  }),
  message: BlockRevenueExplorerMessage,
} as const;

const definition = Component.define(blockRevenueExplorerSpec);
const Message = BlockRevenueExplorerMessage;

const state = {
  init: definition.init(() => ({
    start: 12,
    end: 23,
    hidden: [],
    earlier: false,
    hoverIndex: -1,
  })),
  update: definition.update({
    PickedRange: ($, { months }) =>
      $.evolve({ start: MONTHS - months, end: MONTHS - 1, hoverIndex: -1 }),
    ToggledSeries: ($, { id }) =>
      $.evolve({
        hidden: $.model.hidden.includes(id)
          ? $.model.hidden.filter((x) => x !== id)
          : [...$.model.hidden, id],
      }),
    ToggledEarlier: ($, { on }) => $.evolve({ earlier: on }),
    SetWindow: ($, { start, end }) =>
      $.evolve({
        start: clamp(start, 0, MONTHS - MIN_LEN),
        end: clamp(end, MIN_LEN - 1, MONTHS - 1),
        hoverIndex: -1,
      }),
    Nudged: ($, { part, delta }) =>
      $.evolve({ ...nudgeWindow($.model.start, $.model.end, part, delta), hoverIndex: -1 }),
    Hovered: ($, { index }) => $.evolve({ hoverIndex: index }),
    Ignored: ($) => $.model,
  }),
};

type Model = typeof blockRevenueExplorerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockRevenueExplorerSpec.props.Type
>;

const blockRevenueExplorerStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

const netOf = (i: number) => (added[i] ?? 0) + (upgrades[i] ?? 0) - (lost[i] ?? 0);

export function blockRevenueExplorerView(model: Model) {
  const { start, end } = model;
  const stats = windowStats(start, end);
  const shown = (id: SeriesId) => !model.hidden.includes(id);
  const rangeNumbers: ReadonlyArray<number> = RANGES;
  const activeRange =
    end === MONTHS - 1 && rangeNumbers.includes(stats.len) ? String(stats.len) : 'custom';
  const firstMonth = monthDate(start);
  const lastMonth = monthDate(end);

  const idx = Array.from({ length: stats.len }, (_, i) => start + i);
  const posMax = Math.max(
    ...idx.map(
      (i) => (shown('new') ? (added[i] ?? 0) : 0) + (shown('upgrades') ? (upgrades[i] ?? 0) : 0),
    ),
    0,
  );
  const lostMax = Math.max(...idx.map((i) => lost[i] ?? 0));
  const top = Math.max(5000, Math.ceil(posMax / 5000) * 5000);
  const bottom = shown('lost') ? -Math.max(5000, Math.ceil(lostMax / 5000) * 5000) : 0;

  const rows: Array<FlowRow> = idx.map((i, k) => {
    const before = i - stats.len;
    return {
      date: monthDate(i),
      index: k,
      added: added[i] ?? 0,
      upgrades: upgrades[i] ?? 0,
      lost: lost[i] ?? 0,
      net: netOf(i),
      prevNet: before >= 0 ? netOf(before) : null,
      prevDate: before >= 0 ? monthDate(before) : null,
    };
  });

  const ticks: Array<number> = [];
  for (let t = bottom; t <= top; t += 5000) {
    ticks.push(t);
  }

  return {
    stats,
    shown,
    activeRange,
    firstMonth,
    lastMonth,
    top,
    bottom,
    rows,
    ticks,
  };
}

type BlockRevenueExplorerStateUpdate = Component.Update<
  typeof blockRevenueExplorerSpec.model.Type,
  typeof blockRevenueExplorerSpec.message.Type,
  never,
  typeof blockRevenueExplorerSpec.props.Type
>;

export const blockRevenueExplorerState = {
  ...blockRevenueExplorerStateRaw,
  update: (
    $: BlockRevenueExplorerStateUpdate,
    message: typeof blockRevenueExplorerSpec.message.Type,
  ) => blockRevenueExplorerStateRaw.update($, message),
};
