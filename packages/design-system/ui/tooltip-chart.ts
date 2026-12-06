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

/**
 * The tick label of a tooltip chart's day, as the source formats it:
 * `new Date(value)` reads the ISO date as UTC midnight and the weekday is
 * named in the viewer's own time zone.
 */
export function tooltipChartTick(date: string) {
  return new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
}
