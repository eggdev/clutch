import type { Status } from '@repo/design-system/ui/block-colors';
import {
  NORMAL_SERIES,
  REMINDERS_INDEX,
  SIMULATED_INCIDENT,
  SIM_UPTIME,
  SPIKE_SERIES,
  UPTIME_DAYS,
  UPTIME_INCIDENTS,
  UPTIME_POINTS,
  UPTIME_SERVICES,
  clamp,
  incidentOn,
  pointTime,
  seriesMean,
  serviceByIndex,
} from '@repo/design-system/ui/block-uptime-status-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockUptimeStatusMessage = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number },
  RadioKey: { key: Schema.String },
  BarHovered: { service: Schema.Number, day: Schema.Number },
  BarClicked: { service: Schema.Number, day: Schema.Number },
  StripFocused: { service: Schema.Number },
  StripBlurred: {},
  StripKey: { service: Schema.Number, key: Schema.String },
  ChartHovered: { index: Schema.Number },
  ChartFocused: {},
  ChartBlurred: {},
  ChartKey: { key: Schema.String },
  ToggledSimulation: {},
  OpenedIncident: { id: Schema.String },
  ClosedIncident: {},
  ShownInChart: { index: Schema.Number },
  MeasuredChart: { width: Schema.Number, height: Schema.Number },
  MeasuredStrip: { width: Schema.Number },
});

export const blockUptimeStatusSpec = {
  name: 'DesignSystemBlockUptimeStatus',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    selected: Schema.Number,
    moved: Schema.Number,
    simulating: Schema.Boolean,
    hoverService: Schema.Number,
    hoverDay: Schema.Number,
    focusService: Schema.Number,
    focusDay: Schema.Number,
    chartHover: Schema.Number,
    chartFocus: Schema.Number,
    open: Schema.String,
    lastOpen: Schema.String,
    returned: Schema.Number,
    chartWidth: Schema.Number,
    chartHeight: Schema.Number,
    stripWidth: Schema.Number,
  }),
  message: BlockUptimeStatusMessage,
} as const;

const definition = Component.define(blockUptimeStatusSpec);
const Message = BlockUptimeStatusMessage;

function stepIndex(at: number, last: number, key: string, vertical = false): number {
  if (key === 'ArrowRight' || (vertical && key === 'ArrowDown')) {
    return clamp(at + 1, 0, last);
  }
  if (key === 'ArrowLeft' || (vertical && key === 'ArrowUp')) {
    return clamp(at - 1, 0, last);
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return last;
  }
  return at;
}

const state = {
  init: definition.init(() => ({
    selected: 0,
    moved: 0,
    simulating: false,
    hoverService: -1,
    hoverDay: -1,
    focusService: -1,
    focusDay: UPTIME_DAYS - 1,
    chartHover: -1,
    chartFocus: -1,
    open: '',
    lastOpen: '',
    returned: 0,
    chartWidth: 320,
    chartHeight: 180,
    stripWidth: 280,
  })),
  update: definition.update({
    Selected: ($, { index }) =>
      $.evolve({ selected: clamp(index, 0, UPTIME_SERVICES.length - 1), moved: 0 }),
    RadioKey: ($, { key }) => {
      const at = $.model.selected;
      const index = stepIndex(at, UPTIME_SERVICES.length - 1, key, true);
      return index === at ? $.model : $.evolve({ selected: index, moved: $.model.moved + 1 });
    },
    BarHovered: ($, { service, day }) => $.evolve({ hoverService: service, hoverDay: day }),
    BarClicked: ($, { service, day }) => {
      const found = incidentOn(service, day, $.model.simulating);
      return $.evolve({
        selected: clamp(service, 0, UPTIME_SERVICES.length - 1),
        moved: 0,
        open: found?.id ?? $.model.open,
        focusDay: clamp(day, 0, UPTIME_DAYS - 1),
      });
    },
    StripFocused: ($, { service }) =>
      $.evolve({
        focusService: service,
        focusDay: $.model.focusService === service ? $.model.focusDay : UPTIME_DAYS - 1,
      }),
    StripBlurred: ($) => $.evolve({ focusService: -1 }),
    StripKey: ($, { service, key }) => {
      const day = $.model.focusDay;
      if (key === 'Enter' || key === ' ') {
        const found = incidentOn(service, day, $.model.simulating);
        return $.evolve({ selected: service, moved: 0, open: found?.id ?? $.model.open });
      }
      return $.evolve({ focusDay: stepIndex(day, UPTIME_DAYS - 1, key) });
    },
    ChartHovered: ($, { index }) => $.evolve({ chartHover: index }),
    ChartFocused: ($) =>
      $.model.chartFocus >= 0 ? $.model : $.evolve({ chartFocus: UPTIME_POINTS - 1 }),
    ChartBlurred: ($) => $.evolve({ chartFocus: -1 }),
    ChartKey: ($, { key }) => {
      const at = $.model.chartFocus < 0 ? UPTIME_POINTS - 1 : $.model.chartFocus;
      return $.evolve({
        chartFocus: stepIndex(at, UPTIME_POINTS - 1, key),
        chartHover: -1,
      });
    },
    ToggledSimulation: ($) =>
      $.model.simulating
        ? $.evolve({
            simulating: false,
            open: $.model.open === SIMULATED_INCIDENT.id ? '' : $.model.open,
          })
        : $.evolve({ simulating: true, selected: REMINDERS_INDEX, moved: 0 }),
    OpenedIncident: ($, { id }) => $.evolve({ open: id }),
    ClosedIncident: ($) =>
      $.evolve({ open: '', lastOpen: $.model.open, returned: $.model.returned + 1 }),
    ShownInChart: ($, { index }) =>
      $.evolve({ selected: clamp(index, 0, UPTIME_SERVICES.length - 1), moved: 0 }),
    MeasuredChart: ($, { width, height }) =>
      width === $.model.chartWidth && height === $.model.chartHeight
        ? $.model
        : $.evolve({ chartWidth: Math.max(1, width), chartHeight: Math.max(1, height) }),
    MeasuredStrip: ($, { width }) =>
      width === $.model.stripWidth ? $.model : $.evolve({ stripWidth: Math.max(1, width) }),
  }),
};

type Model = typeof blockUptimeStatusSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockUptimeStatusSpec.props.Type
>;

const blockUptimeStatusStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Derived view model for `BlockUptimeStatus`, shared by web and native. */
export function blockUptimeStatusView(model: Model) {
  const sim = model.simulating;
  const selected = clamp(model.selected, 0, UPTIME_SERVICES.length - 1);
  const service = serviceByIndex(selected);
  const series =
    sim && selected === REMINDERS_INDEX ? SPIKE_SERIES : (NORMAL_SERIES[selected] ?? SPIKE_SERIES);
  const lowest = Math.min(...series);
  const highest = Math.max(...series);
  const domainLow = Math.round(lowest * 0.924);
  const domainHigh = Math.floor(highest * 1.04);
  const ticks = [0, 1, 2, 3].map((k) =>
    Math.round(domainLow + ((domainHigh - domainLow) * (3 - k)) / 3),
  );
  const avgMs = seriesMean(series);
  const barService = model.hoverService >= 0 ? model.hoverService : model.focusService;
  const barDay = model.hoverService >= 0 ? model.hoverDay : model.focusDay;
  const chartAt = model.chartHover >= 0 ? model.chartHover : model.chartFocus;
  const chartValue = chartAt >= 0 ? series[chartAt] : undefined;
  const chartWord =
    chartAt >= 0 && chartValue !== undefined ? `${pointTime(chartAt).long}: ${chartValue} ms` : '';
  const allIncidents = [SIMULATED_INCIDENT, ...UPTIME_INCIDENTS];
  const listed = (sim ? allIncidents : UPTIME_INCIDENTS).slice(0, 4);
  const opened = model.open === '' ? undefined : allIncidents.find((i) => i.id === model.open);
  const uptimeOf = (i: number) =>
    sim && i === REMINDERS_INDEX ? SIM_UPTIME : serviceByIndex(i).uptime;
  const statusOf = (i: number): Status => (sim && i === REMINDERS_INDEX ? 'risk' : 'good');

  return {
    sim,
    selected,
    service,
    series,
    domainLow,
    domainHigh,
    ticks,
    avgMs,
    barService,
    barDay,
    chartAt,
    chartValue,
    chartWord,
    listed,
    opened,
    uptimeOf,
    statusOf,
  };
}

type BlockUptimeStatusStateUpdate = Component.Update<
  typeof blockUptimeStatusSpec.model.Type,
  typeof blockUptimeStatusSpec.message.Type,
  never,
  typeof blockUptimeStatusSpec.props.Type
>;

export const blockUptimeStatusState = {
  ...blockUptimeStatusStateRaw,
  update: ($: BlockUptimeStatusStateUpdate, message: typeof blockUptimeStatusSpec.message.Type) =>
    blockUptimeStatusStateRaw.update($, message),
};
