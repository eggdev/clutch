import type { Datum } from '@repo/design-system/ui/advanced-cartesian/geometry';

export const advancedSeriesNames = ['charts-line', 'charts-area'] as const;
export type AdvancedSeriesName = (typeof advancedSeriesNames)[number];
export const advancedDatasetKeys = ['base', 'shuffle'] as const;
type AdvancedDatasetKey = (typeof advancedDatasetKeys)[number];
export type AdvancedSeries = {
  readonly key: string;
  readonly label: string;
  readonly color: string;
};
export type AdvancedSeriesOption = {
  readonly title: string;
  readonly xKey: string;
  readonly series: ReadonlyArray<AdvancedSeries>;
  readonly datasets: Readonly<Record<AdvancedDatasetKey, ReadonlyArray<Datum>>>;
};

const lineBase = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8),
}));
const lineShuffle = lineBase.map((row, i) => ({
  ...row,
  revenue: Math.round(820 + Math.sin(i * 0.43 + 0.8) * 260 + i * 11),
  cost: Math.round(460 + Math.cos(i * 0.37 + 0.4) * 160 + i * 10),
}));
const areaBase = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  visitors: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  signups: Math.round(420 + Math.cos(i * 0.5) * 120 + i * 9),
}));
const areaShuffle = areaBase.map((row, i) => ({
  ...row,
  visitors: Math.round(780 + Math.sin(i * 0.44 + 0.7) * 250 + i * 16),
  signups: Math.round(360 + Math.cos(i * 0.39 + 0.2) * 145 + i * 12),
}));

export const advancedSeriesOptions: Readonly<Record<AdvancedSeriesName, AdvancedSeriesOption>> = {
  'charts-line': {
    title: 'Revenue and cost',
    xKey: 'date',
    series: [
      { key: 'revenue', label: 'Revenue', color: 'var(--chart-line-primary, var(--chart-1))' },
      { key: 'cost', label: 'Cost', color: 'var(--chart-2)' },
    ],
    datasets: { base: lineBase, shuffle: lineShuffle },
  },
  'charts-area': {
    title: 'Visitors and signups',
    xKey: 'date',
    series: [
      { key: 'visitors', label: 'Visitors', color: 'var(--chart-line-primary, var(--chart-1))' },
      { key: 'signups', label: 'Signups', color: 'var(--chart-2)' },
    ],
    datasets: { base: areaBase, shuffle: areaShuffle },
  },
};
