export const barChartNames = [
  'chart-bar',
  'chart-bar-active',
  'chart-bar-horizontal',
  'chart-bar-interactive',
  'chart-bar-label',
  'chart-bar-label-custom',
  'chart-bar-mixed',
  'chart-bar-multiple',
  'chart-bar-negative',
  'chart-bar-stacked',
] as const;
export type BarName = (typeof barChartNames)[number];
export const lineChartNames = [
  'chart-line',
  'chart-line-dots',
  'chart-line-dots-colors',
  'chart-line-dots-custom',
  'chart-line-interactive',
  'chart-line-label',
  'chart-line-label-custom',
  'chart-line-linear',
  'chart-line-multiple',
  'chart-line-step',
] as const;
export type LineName = (typeof lineChartNames)[number];

export const areaChartNames = [
  'chart-area',
  'chart-area-axes',
  'chart-area-gradient',
  'chart-area-icons',
  'chart-area-interactive',
  'chart-area-legend',
  'chart-area-linear',
  'chart-area-stacked',
  'chart-area-stacked-expand',
  'chart-area-step',
] as const;
export type AreaName = (typeof areaChartNames)[number];
