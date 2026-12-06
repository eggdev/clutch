import {
  HORIZON_DAYS,
  HORIZON_SERIES,
  HORIZON_START,
  addDays,
  clamp,
  fmtMonthDay,
  sortedHorizonSeries,
  spokenGap,
} from '@repo/design-system/ui/block-horizon-chart-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockHorizonChartMessage = UiSchema.TaggedEnum({
  PickedSort: { value: Schema.String },
  PickedBands: { value: Schema.String },
  Hovered: { day: Schema.Number, row: Schema.Number },
  Left: {},
  Focused: {},
  Moved: { day: Schema.Number, row: Schema.Number },
  Blurred: {},
  MeasuredPlot: { width: Schema.Number, height: Schema.Number },
});

export const blockHorizonChartSpec = {
  name: 'DesignSystemBlockHorizonChart',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    sort: Schema.String,
    bands: Schema.Number,
    cursor: Schema.NullOr(Schema.Struct({ day: Schema.Number, row: Schema.Number })),
    plotWidth: Schema.Number,
    plotHeight: Schema.Number,
  }),
  message: BlockHorizonChartMessage,
} as const;

const definition = Component.define(blockHorizonChartSpec);
const Message = BlockHorizonChartMessage;

export type BlockHorizonChartModel = (typeof blockHorizonChartSpec.model)['Type'];

const state = {
  init: definition.init(() => ({
    sort: 'name',
    bands: 3,
    cursor: null,
    plotWidth: 0,
    plotHeight: 0,
  })),
  update: definition.update({
    PickedSort: ($, { value }) => $.evolve({ sort: value }),
    PickedBands: ($, { value }) => $.evolve({ bands: clamp(Number(value) || 3, 1, 4) }),
    Hovered: ($, { day, row }) => $.evolve({ cursor: { day, row } }),
    Left: ($) => $.evolve({ cursor: null }),
    Focused: ($) =>
      $.model.cursor === null ? $.evolve({ cursor: { day: HORIZON_DAYS - 1, row: 0 } }) : $.model,
    Moved: ($, { day, row }) =>
      $.evolve({
        cursor: {
          day: clamp(day, 0, HORIZON_DAYS - 1),
          row: clamp(row, 0, HORIZON_SERIES.length - 1),
        },
      }),
    Blurred: ($) => $.evolve({ cursor: null }),
    MeasuredPlot: ($, { width, height }) =>
      $.model.plotWidth === width && $.model.plotHeight === height
        ? $.model
        : $.evolve({ plotWidth: width, plotHeight: height }),
  }),
};

type Update = Component.Update<
  BlockHorizonChartModel,
  typeof Message.Type,
  never,
  typeof blockHorizonChartSpec.props.Type
>;

const blockHorizonChartStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

function horizonSummary(
  rows: ReturnType<typeof sortedHorizonSeries>,
  day: number,
  date: Date,
  aboveCount: number,
): string {
  let best = rows[0];
  let worst = rows[0];
  for (const s of rows) {
    const g = s.gap[day] ?? 0;
    if (best === undefined || g > (best.gap[day] ?? 0)) {
      best = s;
    }
    if (worst === undefined || g < (worst.gap[day] ?? 0)) {
      worst = s;
    }
  }
  if (best === undefined || worst === undefined) {
    return '';
  }
  return (
    `${fmtMonthDay(date)}: ${aboveCount} of ${rows.length} types above their average. ` +
    `Highest: ${best.name}, ${best.values[day] ?? 0} bookings, ${spokenGap(best.gap[day] ?? 0)}. ` +
    `Lowest: ${worst.name}, ${worst.values[day] ?? 0} bookings, ${spokenGap(worst.gap[day] ?? 0)}.`
  );
}

export function blockHorizonChartView(model: BlockHorizonChartModel) {
  let sortId: 'name' | 'peak' | 'latest' = 'name';
  if (model.sort === 'peak') {
    sortId = 'peak';
  } else if (model.sort === 'latest') {
    sortId = 'latest';
  }
  const rows = sortedHorizonSeries(sortId);
  const count = model.bands;
  const { cursor } = model;
  const day = cursor?.day ?? HORIZON_DAYS - 1;
  const date = addDays(HORIZON_START, day);
  const aboveCount = rows.filter((s) => (s.gap[day] ?? 0) > 0).length;
  const summary = horizonSummary(rows, day, date, aboveCount);

  const cursorSeries = cursor === null ? null : (rows[cursor.row] ?? null);
  const crosshairX = (day / (HORIZON_DAYS - 1)) * 100;

  return {
    rows,
    count,
    cursor,
    day,
    date,
    aboveCount,
    summary,
    cursorSeries,
    crosshairX,
  };
}

type BlockHorizonChartStateUpdate = Component.Update<
  typeof blockHorizonChartSpec.model.Type,
  typeof blockHorizonChartSpec.message.Type,
  never,
  typeof blockHorizonChartSpec.props.Type
>;

export const blockHorizonChartState = {
  ...blockHorizonChartStateRaw,
  update: ($: BlockHorizonChartStateUpdate, message: typeof blockHorizonChartSpec.message.Type) =>
    blockHorizonChartStateRaw.update($, message),
};
