import { dailyTraffic } from '@repo/design-system/ui/bar-chart-data';
import type { ChartSeries } from '@repo/design-system/ui/cartesian-model';
import type { CartesianName } from '@repo/design-system/ui/cartesian-variants';
import { palette } from '@repo/design-system/ui/cartesian-variants';
import { tooltipChartData } from '@repo/design-system/ui/tooltip-chart';

const browsers = [
  { name: 'Chrome', active: 187, mixed: 275, color: palette[0] },
  { name: 'Safari', active: 200, mixed: 200, color: palette[1] },
  { name: 'Firefox', active: 275, mixed: 187, color: palette[2] },
  { name: 'Edge', active: 173, mixed: 173, color: palette[3] },
  { name: 'Other', active: 90, mixed: 90, color: palette[4] },
] as const;
const monthly = [
  { name: 'January', desktop: 186, mobile: 80, negative: 186 },
  { name: 'February', desktop: 305, mobile: 200, negative: 205 },
  { name: 'March', desktop: 237, mobile: 120, negative: -207 },
  { name: 'April', desktop: 73, mobile: 190, negative: 173 },
  { name: 'May', desktop: 209, mobile: 130, negative: -209 },
  { name: 'June', desktop: 214, mobile: 140, negative: 214 },
] as const;
export type Datum = {
  category: string;
  values: ReadonlyArray<{ label: string; value: number; color: string }>;
};
const single = (category: string, label: string, value: number, color: string): Datum => ({
  category,
  values: [{ label, value, color }],
});
export function chartRows(
  name: CartesianName,
  series: ChartSeries,
  range = 90,
): ReadonlyArray<Datum> {
  if (name.startsWith('chart-tooltip')) {
    return tooltipChartData.map((row) => ({
      category: row.date,
      values: [
        { label: 'Running', value: row.running, color: palette[0] },
        { label: 'Swimming', value: row.swimming, color: palette[1] },
      ],
    }));
  }
  if (name === 'chart-area-interactive') {
    return dailyTraffic.slice(-range - 1).map((row) => ({
      category: row.date,
      values: [
        { label: 'Mobile', value: row.mobile, color: palette[1] },
        { label: 'Desktop', value: row.desktop, color: palette[0] },
      ],
    }));
  }
  if (
    name.startsWith('chart-area') &&
    !['chart-area', 'chart-area-linear', 'chart-area-step'].includes(name)
  ) {
    const counts = [45, 100, 150, 50, 100, 160];
    return monthly.map((row, i) => ({
      category: row.name,
      values: [
        ...(name === 'chart-area-stacked-expand'
          ? [{ label: 'Other', value: counts[i] ?? 0, color: palette[2] }]
          : []),
        { label: 'Mobile', value: row.mobile, color: palette[1] },
        { label: 'Desktop', value: row.desktop, color: palette[0] },
      ],
    }));
  }
  switch (name) {
    case 'chart-line-dots-colors':
    case 'chart-line-label-custom': {
      return browsers.map((row) => single(row.name, 'visitors', row.mixed, palette[1]));
    }
    case 'chart-line-interactive': {
      return dailyTraffic.map((row) =>
        single(
          row.date,
          series === 'desktop' ? 'Desktop' : 'Mobile',
          row[series],
          series === 'desktop' ? palette[0] : palette[1],
        ),
      );
    }
    case 'chart-bar-interactive': {
      return dailyTraffic.map((row) =>
        single(
          row.date,
          series === 'desktop' ? 'Desktop' : 'Mobile',
          row[series],
          series === 'desktop' ? palette[1] : palette[0],
        ),
      );
    }
    case 'chart-bar-active':
    case 'chart-bar-mixed': {
      return browsers.map((row) =>
        single(
          row.name,
          'Visitors',
          name === 'chart-bar-active' ? row.active : row.mixed,
          row.color,
        ),
      );
    }
    case 'chart-bar-negative': {
      return monthly.map((row) =>
        single(row.name, 'Visitors', row.negative, row.negative > 0 ? palette[0] : palette[1]),
      );
    }
    case 'chart-line-multiple':
    case 'chart-bar-multiple':
    case 'chart-bar-stacked': {
      return monthly.map((row) => ({
        category: row.name,
        values: [
          { label: 'Desktop', value: row.desktop, color: palette[0] },
          { label: 'Mobile', value: row.mobile, color: palette[1] },
        ],
      }));
    }
    default: {
      return monthly.map((row) =>
        single(
          row.name,
          'Desktop',
          row.desktop,
          name === 'chart-bar-label-custom' ? palette[1] : palette[0],
        ),
      );
    }
  }
}
