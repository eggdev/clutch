import type { RadarChartName, RadarDatum, RadarSeries } from '@repo/design-system/ui/radar-chart';

const months = ['January', 'February', 'March', 'April', 'May', 'June'] as const;
const desktopData = [186, 305, 237, 273, 209, 214] as const;
const dotsData = [186, 305, 237, 273, 209, 214] as const;
const circleFillData = [186, 285, 237, 203, 209, 264] as const;
const gridFillData = [186, 285, 237, 203, 209, 264] as const;
const standardMobile = [80, 200, 120, 190, 130, 140] as const;
const customDesktop = [186, 305, 237, 73, 209, 214] as const;
const linesDesktop = [186, 185, 207, 173, 160, 174] as const;
const linesMobile = [160, 170, 180, 160, 190, 204] as const;

function rows(
  desktop: ReadonlyArray<number>,
  mobile?: ReadonlyArray<number>,
): ReadonlyArray<RadarDatum> {
  return months.map((label, index) => ({
    label,
    values: mobile
      ? { desktop: desktop[index] ?? 0, mobile: mobile[index] ?? 0 }
      : { desktop: desktop[index] ?? 0 },
  }));
}

const series = {
  desktop: { key: 'desktop', label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { key: 'mobile', label: 'Mobile', color: 'var(--chart-2)' },
} as const;
export type Variant = {
  readonly title: string;
  readonly data: ReadonlyArray<RadarDatum>;
  readonly series: ReadonlyArray<RadarSeries>;
  readonly grid: 'polygon' | 'circle' | 'none';
  readonly radialLines: boolean;
  readonly customRadius?: number;
  readonly angleAxis: boolean;
  readonly radiusAxisAngle?: number;
  readonly customLabels: boolean;
  readonly legend: boolean;
  readonly margin: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  readonly containerMaxHeight: number;
};

const one = (
  key: 'desktop' | 'mobile',
  opacity = 0.6,
  dots = false,
  stroke?: string,
  strokeWidth = 0,
): Array<RadarSeries> => [
  {
    ...series[key],
    fillOpacity: opacity,
    stroke: stroke ?? series[key].color,
    strokeWidth,
    dots,
    dotRadius: dots ? 4 : 0,
  },
];
const two = (opacity = 0.6): Array<RadarSeries> => [
  {
    ...series.desktop,
    fillOpacity: opacity,
    stroke: series.desktop.color,
    strokeWidth: 0,
    dots: false,
    dotRadius: 0,
  },
  {
    ...series.mobile,
    fillOpacity: 0.6,
    stroke: series.mobile.color,
    strokeWidth: 0,
    dots: false,
    dotRadius: 0,
  },
];
const standard = rows(desktopData);
const customData = rows(customDesktop, standardMobile);
export const variants: Record<RadarChartName, Variant> = {
  'chart-radar': {
    title: 'Radar Chart',
    data: standard,
    series: one('desktop', 0.6, false, 'var(--chart-1)'),
    grid: 'polygon',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-dots': {
    title: 'Radar Chart - Dots',
    data: rows(dotsData),
    series: one('desktop', 0.6, true),
    grid: 'polygon',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-grid-circle-fill': {
    title: 'Radar Chart - Grid Circle Filled',
    data: rows(circleFillData),
    series: one('desktop', 0.5),
    grid: 'circle',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-grid-circle-no-lines': {
    title: 'Radar Chart - Grid Circle - No lines',
    data: standard,
    series: one('desktop', 0.6, true),
    grid: 'circle',
    radialLines: false,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-grid-circle': {
    title: 'Radar Chart - Grid Circle',
    data: standard,
    series: one('desktop', 0.6, true),
    grid: 'circle',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-grid-custom': {
    title: 'Radar Chart - Grid Custom',
    data: standard,
    series: one('desktop'),
    grid: 'polygon',
    radialLines: false,
    customRadius: 90,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-grid-fill': {
    title: 'Radar Chart - Grid Filled',
    data: rows(gridFillData),
    series: one('desktop', 0.5),
    grid: 'polygon',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-grid-none': {
    title: 'Radar Chart - Grid None',
    data: standard,
    series: one('desktop', 0.6, true),
    grid: 'none',
    radialLines: false,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-icons': {
    title: 'Radar Chart - Icons',
    data: rows(customDesktop, standardMobile),
    series: two(),
    grid: 'polygon',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: true,
    margin: { top: -40, right: 0, bottom: -10, left: 0 },
    containerMaxHeight: 250,
  },
  'chart-radar-label-custom': {
    title: 'Radar Chart - Custom Label',
    data: customData,
    series: two(),
    grid: 'polygon',
    radialLines: true,
    angleAxis: true,
    customLabels: true,
    legend: false,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    containerMaxHeight: 250,
  },
  'chart-radar-legend': {
    title: 'Radar Chart - Legend',
    data: customData,
    series: two(),
    grid: 'polygon',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: true,
    margin: { top: -40, right: 0, bottom: -10, left: 0 },
    containerMaxHeight: 250,
  },
  'chart-radar-lines-only': {
    title: 'Radar Chart - Lines Only',
    data: rows(linesDesktop, linesMobile),
    series: [
      {
        ...series.desktop,
        fillOpacity: 0,
        stroke: series.desktop.color,
        strokeWidth: 2,
        dots: false,
        dotRadius: 0,
      },
      {
        ...series.mobile,
        fillOpacity: 0,
        stroke: series.mobile.color,
        strokeWidth: 2,
        dots: false,
        dotRadius: 0,
      },
    ],
    grid: 'polygon',
    radialLines: false,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-multiple': {
    title: 'Radar Chart - Multiple',
    data: customData,
    series: two(),
    grid: 'polygon',
    radialLines: true,
    angleAxis: true,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
  'chart-radar-radius': {
    title: 'Radar Chart - Radius Axis',
    data: customData,
    series: two(),
    grid: 'polygon',
    radialLines: true,
    angleAxis: false,
    radiusAxisAngle: 60,
    customLabels: false,
    legend: false,
    margin: { top: 5, right: 5, bottom: 5, left: 5 },
    containerMaxHeight: 250,
  },
};
