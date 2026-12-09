import { PieChart } from '@repo/design-system/ui/native/pie-chart';
import { RadarChart } from '@repo/design-system/ui/native/radar-chart';
import { RadialChart } from '@repo/design-system/ui/native/radial-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { pieDemos } from '@repo/design-system/ui/pie-chart';
import { radarDemos } from '@repo/design-system/ui/radar-chart';
import { radialDemos } from '@repo/design-system/ui/radial-chart';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';
import { galleryBarCharts } from '@/src/gallery-bar-charts';
import { galleryTraceCharts } from '@/src/gallery-trace-charts';

export function galleryCharts<M>(h: ThemedH<M>) {
  return {
    ...galleryAdvancedSeries(h),
    ...galleryTraceCharts(h),
    ...pieDemos((name) => PieChart(h, { name })),
    ...radialDemos((name) => RadialChart(h, { name })),
    ...radarDemos((name) => RadarChart(h, { name })),
    ...galleryBarCharts(h),
  };
}
