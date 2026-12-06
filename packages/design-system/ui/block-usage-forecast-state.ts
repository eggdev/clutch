import {
  FORECAST_DAYS,
  FORECAST_SERIES,
  clamp,
  costOf,
  crossingOf,
  fmtInt,
  fmtMonthDay,
  forecastDayDate,
  usageById,
} from '@repo/design-system/ui/block-usage-forecast-data';
import type { UsageId } from '@repo/design-system/ui/block-usage-forecast-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockUsageForecastMessage = UiSchema.TaggedEnum({
  PickedTab: { tab: Schema.String },
  SetBudget: { value: Schema.Number },
  StepBudget: { delta: Schema.Number },
  HoveredDay: { index: Schema.Number },
  FocusedDay: { index: Schema.Number },
  BlurredChart: {},
  Measured: { width: Schema.Number, height: Schema.Number },
});

export const blockUsageForecastSpec = {
  name: 'DesignSystemBlockUsageForecast',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    tab: Schema.Literals(['reminders', 'video', 'forms']),
    budgetReminders: Schema.Number,
    budgetVideo: Schema.Number,
    budgetForms: Schema.Number,
    hoverIndex: Schema.Number,
    focusIndex: Schema.Number,
    plotWidth: Schema.Number,
    plotHeight: Schema.Number,
  }),
  message: BlockUsageForecastMessage,
} as const;

const definition = Component.define(blockUsageForecastSpec);
const Message = BlockUsageForecastMessage;

function tabOf(value: string): UsageId {
  if (value === 'video' || value === 'forms') {
    return value;
  }
  return 'reminders';
}

type Model = typeof blockUsageForecastSpec.model.Type;

function budgetOf(model: Model, tab: UsageId): number {
  if (tab === 'video') {
    return model.budgetVideo;
  }
  if (tab === 'forms') {
    return model.budgetForms;
  }
  return model.budgetReminders;
}

function evolveBudget(model: Model, value: number) {
  const usage = usageById(model.tab);
  const snapped = clamp(Math.round(value / usage.step) * usage.step, usage.step, usage.top);
  if (usage.id === 'video') {
    return { budgetVideo: snapped };
  }
  if (usage.id === 'forms') {
    return { budgetForms: snapped };
  }
  return { budgetReminders: snapped };
}

const state = {
  init: definition.init(() => ({
    tab: 'reminders' as const,
    budgetReminders: 8000,
    budgetVideo: 45_000,
    budgetForms: 2000,
    hoverIndex: -1,
    focusIndex: -1,
    plotWidth: 320,
    plotHeight: 220,
  })),
  update: definition.update({
    PickedTab: ($, { tab }) => $.evolve({ tab: tabOf(tab), hoverIndex: -1, focusIndex: -1 }),
    SetBudget: ($, { value }) => $.evolve(evolveBudget($.model, value)),
    StepBudget: ($, { delta }) => {
      const current = budgetOf($.model, $.model.tab);
      return $.evolve(evolveBudget($.model, current + delta));
    },
    HoveredDay: ($, { index }) =>
      $.evolve({ hoverIndex: index < 0 ? -1 : clamp(index, 0, FORECAST_DAYS - 1) }),
    FocusedDay: ($, { index }) =>
      $.evolve({ focusIndex: clamp(index, 0, FORECAST_DAYS - 1), hoverIndex: -1 }),
    BlurredChart: ($) => $.evolve({ focusIndex: -1 }),
    Measured: ($, { width, height }) =>
      width === $.model.plotWidth && height === $.model.plotHeight
        ? $.model
        : $.evolve({ plotWidth: Math.max(1, width), plotHeight: Math.max(1, height) }),
  }),
};

type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockUsageForecastSpec.props.Type
>;

const blockUsageForecastStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Derived view model for `BlockUsageForecast`, shared by web and native. */
export function blockUsageForecastView(model: Model) {
  const usage = usageById(model.tab);
  const rows = FORECAST_SERIES[usage.id];
  const budget = budgetOf(model, usage.id);
  const crossing = crossingOf(rows, budget);
  const headline =
    crossing === null
      ? `${usage.noun} stay under the budget this period.`
      : `${usage.noun} ${crossing.passed ? 'passed' : 'reach'} the budget on ${fmtMonthDay(forecastDayDate(crossing.day))}.`;
  const usedPct = (usage.used / budget) * 100;
  const costMid = costOf(usage, usage.projected, budget);
  const costLow = costOf(usage, usage.low, budget);
  const costHigh = costOf(usage, usage.high, budget);
  const noExtra = costHigh === 0;
  const ticks = [0, 1, 2, 3].map((i) => i * usage.tick);
  const activeIndex = model.hoverIndex >= 0 ? model.hoverIndex : model.focusIndex;
  const activeRow = activeIndex >= 0 ? rows[activeIndex] : undefined;
  const handleText = `${fmtInt(budget)} ${usage.unit}. ${headline}`;

  return {
    usage,
    rows,
    budget,
    crossing,
    headline,
    usedPct,
    costMid,
    costLow,
    costHigh,
    noExtra,
    ticks,
    activeIndex,
    activeRow,
    handleText,
  };
}

type BlockUsageForecastStateUpdate = Component.Update<
  typeof blockUsageForecastSpec.model.Type,
  typeof blockUsageForecastSpec.message.Type,
  never,
  typeof blockUsageForecastSpec.props.Type
>;

export const blockUsageForecastState = {
  ...blockUsageForecastStateRaw,
  update: ($: BlockUsageForecastStateUpdate, message: typeof blockUsageForecastSpec.message.Type) =>
    blockUsageForecastStateRaw.update($, message),
};
