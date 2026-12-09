import {
  blockStatusProps,
  count,
  fill,
  percent,
  slotAt,
  statusProps,
  withLabels,
} from '@repo/design-system/ui/block-analytics';
import {
  clamp,
  clinicOf,
  sortedClinics,
  totalsOf,
} from '@repo/design-system/ui/block-small-multiples-data';
import { smallMultiplesLabels } from '@repo/design-system/ui/block-small-multiples-options';
import type { BlockSmallMultiplesOptions } from '@repo/design-system/ui/block-small-multiples-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockSmallMultiplesMessage = UiSchema.TaggedEnum({
  PickedSort: { sort: Schema.String },
  PickedScale: { scale: Schema.String },
  DimmedFlat: { on: Schema.Boolean },
  Hovered: { week: Schema.Number },
  Nudged: { delta: Schema.Number },
  Retried: {},
});

const BlockSmallMultiplesEvents = UiSchema.TaggedEnum({ RetryAsked: {} });

export const blockSmallMultiplesSpec = {
  name: 'DesignSystemBlockSmallMultiples',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    series: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        values: Schema.Array(Schema.Number),
      }),
    ),
    periods: Schema.Array(Schema.String),
    gridLabel: Schema.String,
    seriesLabel: Schema.String,
    totalLabel: Schema.String,
    flatBelow: Schema.Number,
    defaultSort: Schema.String,
    defaultScale: Schema.String,
    defaultDimFlat: Schema.Boolean,
    ...blockStatusProps,
  }),
  model: Schema.Struct({
    sort: Schema.String,
    scale: Schema.String,
    dim: Schema.Boolean,
    hover: Schema.Number,
  }),
  message: BlockSmallMultiplesMessage,
  events: BlockSmallMultiplesEvents,
} as const;

type Props = typeof blockSmallMultiplesSpec.props.Type;
type Model = typeof blockSmallMultiplesSpec.model.Type;
const Message = BlockSmallMultiplesMessage;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockSmallMultiplesEvents.Type,
  Props
>;

const definition = Component.define(blockSmallMultiplesSpec);

export const blockSmallMultiplesState = {
  init: definition.init(($) => ({
    sort: $.props.defaultSort,
    scale: $.props.defaultScale,
    dim: $.props.defaultDimFlat,
    hover: -1,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedSort: ({ sort }) => $.evolve({ sort }),
      PickedScale: ({ scale }) => $.evolve({ scale }),
      DimmedFlat: ({ on }) => $.evolve({ dim: on }),
      Hovered: ({ week }) => $.evolve({ hover: week }),
      Nudged: ({ delta }) => {
        if (delta === 0) {
          return $.evolve({ hover: -1 });
        }
        const last = $.props.periods.length - 1;
        const base = $.model.hover < 0 ? last : $.model.hover;
        return $.evolve({ hover: clamp(base + delta, 0, last) });
      },
      Retried: () => $.emit(BlockSmallMultiplesEvents.RetryAsked()),
    }),
};

/** What `BlockSmallMultiples(h, options)` hands the component as props. */
export const blockSmallMultiplesProps = <M>(options: BlockSmallMultiplesOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  series: options.series,
  periods: options.periods,
  gridLabel: options.gridLabel,
  seriesLabel: options.seriesLabel,
  totalLabel: options.totalLabel,
  flatBelow: options.flatBelow ?? 4,
  defaultSort: options.defaultSort ?? 'latest',
  defaultScale: options.defaultScale ?? 'own',
  defaultDimFlat: options.defaultDimFlat ?? true,
  ...statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockSmallMultiplesEmit = <M>(options: BlockSmallMultiplesOptions<M>) => ({
  RetryAsked: () => options.onRetry?.(),
});

/** `2026-05-04` as a local date. */
const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** The cells in order, the shown period and its total, and the words each host prints. */
export function blockSmallMultiplesView(props: Props, model: Model) {
  const labels = withLabels(smallMultiplesLabels, props.labels);
  const monthDay = new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' });
  const periodLabel = (k: number) => {
    const iso = props.periods[k];
    return iso === undefined ? '' : monthDay.format(dayOf(iso));
  };
  const clinics = props.series.map(clinicOf);
  const all = totalsOf(clinics, props.periods.length);
  const last = props.periods.length - 1;
  const at = model.hover >= 0 ? model.hover : last;
  const pct = percent(props.locale);
  return {
    labels,
    int: count(props.locale),
    pct,
    order: sortedClinics(clinics, model.sort),
    all,
    at,
    last,
    total: all.totals[at] ?? 0,
    shared: model.scale === 'shared',
    slot: (index: number) => slotAt(index),
    periodLabel,
    summary:
      model.hover < 0
        ? fill(labels.latestPeriod, { date: periodLabel(last) })
        : fill(labels.periodOf, { date: periodLabel(model.hover) }),
    flatNote: fill(labels.flatNote, { pct: pct(props.flatBelow) }),
    sorts: [
      { value: 'latest', label: labels.latest },
      { value: 'growth', label: labels.growth },
      { value: 'name', label: labels.name },
    ],
    scales: [
      { value: 'own', label: labels.ownScale },
      { value: 'shared', label: labels.sharedScale },
    ],
  };
}
export type SmallMultiplesView = ReturnType<typeof blockSmallMultiplesView>;
