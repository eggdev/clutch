import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const tooltipChartNames = [
  'chart-tooltip-default',
  'chart-tooltip-advanced',
  'chart-tooltip-formatter',
  'chart-tooltip-icons',
  'chart-tooltip-indicator-line',
  'chart-tooltip-indicator-none',
  'chart-tooltip-label-custom',
  'chart-tooltip-label-formatter',
  'chart-tooltip-label-none',
] as const;
export { tooltipChartNames };
export type TooltipChartName = (typeof tooltipChartNames)[number];

const titles: Record<TooltipChartName, string> = {
  'chart-tooltip-default': 'Tooltip - Default',
  'chart-tooltip-advanced': 'Tooltip - Advanced',
  'chart-tooltip-formatter': 'Tooltip - Formatter',
  'chart-tooltip-icons': 'Tooltip - Icons',
  'chart-tooltip-indicator-line': 'Tooltip - Line Indicator',
  'chart-tooltip-indicator-none': 'Tooltip - No Indicator',
  'chart-tooltip-label-custom': 'Tooltip - Custom label',
  'chart-tooltip-label-formatter': 'Tooltip - Label Formatter',
  'chart-tooltip-label-none': 'Tooltip - No Label',
};

export function tooltipDemos<T>(render: (name: TooltipChartName) => T) {
  return {
    'chart-tooltip-default': () => render('chart-tooltip-default'),
    'chart-tooltip-advanced': () => render('chart-tooltip-advanced'),
    'chart-tooltip-formatter': () => render('chart-tooltip-formatter'),
    'chart-tooltip-icons': () => render('chart-tooltip-icons'),
    'chart-tooltip-indicator-line': () => render('chart-tooltip-indicator-line'),
    'chart-tooltip-indicator-none': () => render('chart-tooltip-indicator-none'),
    'chart-tooltip-label-custom': () => render('chart-tooltip-label-custom'),
    'chart-tooltip-label-formatter': () => render('chart-tooltip-label-formatter'),
    'chart-tooltip-label-none': () => render('chart-tooltip-label-none'),
  } satisfies Record<TooltipChartName, () => T>;
}

export const tooltipChartData = [
  { date: '2024-07-15', running: 450, swimming: 300 },
  { date: '2024-07-16', running: 380, swimming: 420 },
  { date: '2024-07-17', running: 520, swimming: 120 },
  { date: '2024-07-18', running: 140, swimming: 550 },
  { date: '2024-07-19', running: 600, swimming: 350 },
  { date: '2024-07-20', running: 480, swimming: 400 },
] as const;

const series = [
  { key: 'running', label: 'Running', color: 'var(--chart-1)', icon: 'Footprints' },
  { key: 'swimming', label: 'Swimming', color: 'var(--chart-2)', icon: 'Waves' },
] as const;

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function tooltipChartDateLabel(date: string) {
  return weekday.format(new Date(`${date}T00:00:00Z`));
}

export function tooltipChartFullDate(date: string) {
  return fullDate.format(new Date(`${date}T00:00:00Z`));
}

type TooltipChartRow = {
  key: (typeof series)[number]['key'];
  label: string;
  value: number;
  color: string;
  icon?: string;
};

function tooltipLabel(customLabel: boolean, labelFormatter: boolean, date: string) {
  if (customLabel) {
    return 'Activities';
  }
  return labelFormatter ? tooltipChartFullDate(date) : date;
}

function tooltipIndicator(name: TooltipChartName, customLabel: boolean, hideIndicator: boolean) {
  if (name === 'chart-tooltip-indicator-line' || customLabel) {
    return 'line';
  }
  return hideIndicator ? 'none' : 'dot';
}

export function tooltipChartPresentation(name: TooltipChartName, index = 0) {
  const datum =
    tooltipChartData[Math.max(0, Math.min(tooltipChartData.length - 1, index))] ??
    tooltipChartData[0];
  const advanced = name === 'chart-tooltip-advanced';
  const customLabel = name === 'chart-tooltip-label-custom';
  const labelFormatter = name === 'chart-tooltip-label-formatter';
  const hideLabel =
    name === 'chart-tooltip-label-none' || advanced || name === 'chart-tooltip-formatter';
  const hideIndicator =
    name === 'chart-tooltip-indicator-none' || name === 'chart-tooltip-label-none';
  const rows: Array<TooltipChartRow> = series.map((item) => ({
    key: item.key,
    label: item.label,
    value: datum[item.key],
    color: item.color,
    ...(name === 'chart-tooltip-icons' ? { icon: item.icon } : {}),
  }));
  return {
    name,
    title: titles[name],
    description: {
      'chart-tooltip-default': 'Default tooltip with ChartTooltipContent.',
      'chart-tooltip-advanced': 'Tooltip with custom formatter and total.',
      'chart-tooltip-formatter': 'Tooltip with custom formatter .',
      'chart-tooltip-icons': 'Tooltip with icons.',
      'chart-tooltip-indicator-line': 'Tooltip with line indicator.',
      'chart-tooltip-indicator-none': 'Tooltip with no indicator.',
      'chart-tooltip-label-custom': 'Tooltip with custom label from chartConfig.',
      'chart-tooltip-label-formatter': 'Tooltip with label formatter.',
      'chart-tooltip-label-none': 'Tooltip with no label.',
    }[name],
    data: tooltipChartData,
    series,
    rows,
    date: datum.date,
    tickLabel: tooltipChartDateLabel(datum.date),
    label: hideLabel ? undefined : tooltipLabel(customLabel, labelFormatter, datum.date),
    valueFormat: advanced || name === 'chart-tooltip-formatter' ? 'kcal' : undefined,
    total: advanced ? datum.running + datum.swimming : undefined,
    indicator: tooltipIndicator(name, customLabel, hideIndicator),
    hideLabel,
    hideIndicator,
    margins: { top: 5, right: 5, bottom: 5, left: 5, xAxisTickMargin: 10 },
    domain: { x: tooltipChartData.map((row) => row.date), y: [0, 600] as const },
    cursor: false,
  } as const;
}

export function tooltipChartIndexAt(x: number, width: number) {
  const left = 38;
  const right = width - 14;
  return Math.max(
    0,
    Math.min(
      tooltipChartData.length - 1,
      Math.floor(((x - left) / (right - left)) * tooltipChartData.length),
    ),
  );
}

export function tooltipChartBars(width = 640, height = 280) {
  const left = 38;
  const right = 14;
  const top = 12;
  const bottom = 32;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const band = plotWidth / tooltipChartData.length;
  const barWidth = Math.min(44, band * 0.55);
  return tooltipChartData.flatMap((datum, index) => {
    const x = left + band * (index + 0.5) - barWidth / 2;
    const runningHeight = (datum.running / 600) * plotHeight;
    const swimmingHeight = (datum.swimming / 600) * plotHeight;
    return [
      {
        key: `${index}-running`,
        x,
        y: top + plotHeight - runningHeight,
        width: barWidth,
        height: runningHeight,
        color: 'var(--chart-1)',
      },
      {
        key: `${index}-swimming`,
        x,
        y: top + plotHeight - runningHeight - swimmingHeight,
        width: barWidth,
        height: swimmingHeight,
        color: 'var(--chart-2)',
      },
    ];
  });
}
const point = { x: Schema.Number, y: Schema.Number };
const tooltipChartMessages = {
  Resize: { width: Schema.Number, height: Schema.Number },
  Hover: { index: Schema.Int, ...point },
  Touched: point,
  Located: point,
};
export const TooltipChartMessage = UiSchema.TaggedEnum(tooltipChartMessages);
const TooltipChartModel = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  index: Schema.Int,
});
export const tooltipChartSpec = {
  name: 'DesignSystemTooltipChart',
  props: Schema.Struct({ name: Schema.Literals(tooltipChartNames) }),
  message: TooltipChartMessage,
  model: TooltipChartModel,
};
type TooltipChartModel = typeof TooltipChartModel.Type;
export const tooltipChartBehavior = {
  init: (): TooltipChartModel => ({ width: 640, height: 280, index: 0 }),
  update: {
    Resize: ({ model }: { model: TooltipChartModel }, size: { width: number; height: number }) => ({
      ...model,
      ...size,
    }),
    Hover: ({ model }: { model: TooltipChartModel }, hover: { index: number }) => ({
      ...model,
      index: hover.index,
    }),
    Touched: ({ model }: { model: TooltipChartModel }) => model,
    Located: ({ model }: { model: TooltipChartModel }, location: { x: number }) => ({
      ...model,
      index: tooltipChartIndexAt(location.x * 640, 640),
    }),
  },
};
export function tooltipChartKey(index: number, direction: number) {
  return TooltipChartMessage.Hover({
    index: Math.max(0, Math.min(tooltipChartData.length - 1, index + direction)),
    x: 0,
    y: 0,
  });
}
