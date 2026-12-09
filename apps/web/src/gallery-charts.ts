import { areaDemos } from '@repo/design-system/ui/area-chart';
import { lineDemos } from '@repo/design-system/ui/line-chart';
import { pieDemos } from '@repo/design-system/ui/pie-chart';
import { radarDemos } from '@repo/design-system/ui/radar-chart';
import { radialDemos } from '@repo/design-system/ui/radial-chart';
import { AreaChart } from '@repo/design-system/ui/web/area-chart';
import { LineChart } from '@repo/design-system/ui/web/line-chart';
import { PieChart } from '@repo/design-system/ui/web/pie-chart';
import { RadarChart } from '@repo/design-system/ui/web/radar-chart';
import { RadialChart } from '@repo/design-system/ui/web/radial-chart';
import type { Html } from 'effect/ui/html';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';
import { galleryBarCharts } from '@/src/gallery-bar-charts';

export function galleryCharts<M>(h: Html.H<M>) {
  return {
    ...galleryAdvancedSeries(h),
    ...areaDemos((name) => AreaChart(h, { name })),
    ...lineDemos((name) => LineChart(h, { name })),
    ...pieDemos((name) => PieChart(h, { name })),
    ...radialDemos((name) => RadialChart(h, { name })),
    ...radarDemos((name) => RadarChart(h, { name })),
    ...galleryBarCharts(h),
  };
}
