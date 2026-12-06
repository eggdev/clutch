import { ChartChromeCard } from '@repo/design-system/ui/web/chart-chrome';
import { ShadcnChartShowcase } from '@repo/design-system/ui/web/shadcn-chart-showcase';
import type { Html } from 'effect/ui/html';

/** The chart chrome and shadcn chart pages of the source gallery, as one route each. */
export function galleryChartsChrome<M>(h: Html.H<M>) {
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
