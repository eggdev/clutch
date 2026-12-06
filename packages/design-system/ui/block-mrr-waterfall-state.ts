import {
  WATERFALL_KINDS,
  WATERFALL_PERIODS,
  fmtSignedPct,
  fmtSignedUsd,
  fmtUsd,
  niceStep,
  pctChange,
  stepsOf,
} from '@repo/design-system/ui/block-mrr-waterfall-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockMrrWaterfallMessage = UiSchema.TaggedEnum({
  PickedPeriod: { id: Schema.String },
  PickedUnit: { id: Schema.String },
  Hovered: { row: Schema.String },
  Selected: { kind: Schema.String },
});

export const blockMrrWaterfallSpec = {
  name: 'DesignSystemBlockMrrWaterfall',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    period: Schema.String,
    unit: Schema.String,
    selected: Schema.String,
    hovered: Schema.String,
  }),
  message: BlockMrrWaterfallMessage,
} as const;

const definition = Component.define(blockMrrWaterfallSpec);
const Message = BlockMrrWaterfallMessage;

const state = {
  init: definition.init(() => ({
    period: 'sep',
    unit: 'dollars',
    selected: 'new',
    hovered: '',
  })),
  update: definition.update({
    PickedPeriod: ($, { id }) => $.evolve({ period: id, hovered: '' }),
    PickedUnit: ($, { id }) => $.evolve({ unit: id }),
    Hovered: ($, { row }) => ($.model.hovered === row ? $.model : $.evolve({ hovered: row })),
    Selected: ($, { kind }) => $.evolve({ selected: kind }),
  }),
};

type Model = typeof blockMrrWaterfallSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockMrrWaterfallSpec.props.Type
>;

const blockMrrWaterfallStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Derived view model for `BlockMrrWaterfall`, shared by web and native. */
export function blockMrrWaterfallView(model: Model) {
  const defaultPeriod = {
    id: 'sep',
    label: 'Sep',
    sentence: 'September 2026',
    start: 16_901,
    end: 16_901,
    accounts: { new: [], upgrades: [], returned: [], downgrades: [], left: [] },
    amounts: { new: 0, upgrades: 0, returned: 0, downgrades: 0, left: 0 },
  };
  const defaultKind = { kind: 'new' as const, label: 'New', title: 'New accounts' };
  const p =
    WATERFALL_PERIODS.find((x) => x.id === model.period) ??
    WATERFALL_PERIODS[2] ??
    WATERFALL_PERIODS[0] ??
    defaultPeriod;
  const percent = model.unit === 'percent';
  const steps = stepsOf(p);
  const scale = (v: number) => (percent ? (v / p.start) * 100 : v);
  const show = (v: number) => (percent ? `${v.toFixed(1)}%` : fmtUsd(v));
  const showSigned = (v: number) => (percent ? fmtSignedPct(scale(v)) : fmtSignedUsd(v));

  const edges = steps.flatMap((s) => (s.tone === 'total' ? [] : [s.from, s.to]));
  const lowest = Math.min(p.start, ...edges.map(scale));
  const highest = Math.max(p.start, ...edges.map(scale));
  const span = Math.max(highest - lowest, 1e-9);
  const rawStep = 0.76 * span;
  const step = percent ? rawStep : niceStep(rawStep);
  const lo = percent ? lowest - 0.68 * span : Math.floor((lowest - 0.68 * span) / step) * step;
  const hi = lo + 3 * step;
  const at = (v: number) => ((scale(v) - lo) / (hi - lo)) * 100;
  const gridlines = [0, 1, 2, 3].map((i) => lo + i * step);

  const kind =
    WATERFALL_KINDS.find((k) => k.kind === model.selected) ?? WATERFALL_KINDS[0] ?? defaultKind;
  const list = p.accounts[kind.kind];
  const added = p.amounts.new + p.amounts.upgrades + p.amounts.returned;
  const removed = -(p.amounts.downgrades + p.amounts.left);
  const kept = ((p.start + p.amounts.downgrades + p.amounts.left) / p.start) * 100;
  const keptPlus =
    ((p.start + p.amounts.downgrades + p.amounts.left + p.amounts.upgrades) / p.start) * 100;
  const gain = removed === 0 ? 0 : added / removed;
  const rose = p.end >= p.start;
  const endingDeltaPct = pctChange(p.end, p.start);

  return {
    p,
    percent,
    steps,
    scale,
    show,
    showSigned,
    lo,
    hi,
    step,
    at,
    gridlines,
    kind,
    list,
    added,
    removed,
    kept,
    keptPlus,
    gain,
    rose,
    endingDeltaPct,
  };
}

type BlockMrrWaterfallStateUpdate = Component.Update<
  typeof blockMrrWaterfallSpec.model.Type,
  typeof blockMrrWaterfallSpec.message.Type,
  never,
  typeof blockMrrWaterfallSpec.props.Type
>;

export const blockMrrWaterfallState = {
  ...blockMrrWaterfallStateRaw,
  update: ($: BlockMrrWaterfallStateUpdate, message: typeof blockMrrWaterfallSpec.message.Type) =>
    blockMrrWaterfallStateRaw.update($, message),
};
