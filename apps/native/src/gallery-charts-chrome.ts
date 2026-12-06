import { ChartChromeCard } from '@repo/design-system/ui/native/chart-chrome';
import { ShadcnChartShowcase } from '@repo/design-system/ui/native/shadcn-chart-showcase';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The chart chrome and shadcn chart pages of the source gallery, as one route each. */
export function galleryChartsChrome<M>(h: ThemedH<M>) {
  return {
    'charts-cursor-tooltip': () => ChartChromeCard(h, { name: 'charts-cursor-tooltip' }),
    'charts-legend-hover': () => ChartChromeCard(h, { name: 'charts-legend-hover' }),
    'charts-legend-progress': () => ChartChromeCard(h, { name: 'charts-legend-progress' }),
    'charts-shadcn-axis-label': () => ShadcnChartShowcase(h, { name: 'charts-shadcn-axis-label' }),
    'charts-shadcn-default-legend': () =>
      ShadcnChartShowcase(h, { name: 'charts-shadcn-default-legend' }),
    'charts-shadcn-default-tooltip': () =>
      ShadcnChartShowcase(h, { name: 'charts-shadcn-default-tooltip' }),
    'charts-shadcn-title-desc': () => ShadcnChartShowcase(h, { name: 'charts-shadcn-title-desc' }),
  };
}
