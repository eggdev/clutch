import { areaDemos } from '@repo/design-system/ui/area-chart';
import { barDemos } from '@repo/design-system/ui/bar-chart';
import { lineDemos } from '@repo/design-system/ui/line-chart';
import { pieDemos } from '@repo/design-system/ui/pie-chart';
import { radarDemos } from '@repo/design-system/ui/radar-chart';
import { radialDemos } from '@repo/design-system/ui/radial-chart';
import { tooltipDemos } from '@repo/design-system/ui/tooltip-chart';
import { AreaChart } from '@repo/design-system/ui/web/area-chart';
import { BarChart } from '@repo/design-system/ui/web/bar-chart';
import { LineChart } from '@repo/design-system/ui/web/line-chart';
import { PieChart } from '@repo/design-system/ui/web/pie-chart';
import { RadarChart } from '@repo/design-system/ui/web/radar-chart';
import { RadialChart } from '@repo/design-system/ui/web/radial-chart';
import { TooltipChart } from '@repo/design-system/ui/web/tooltip-chart';
import type { Html } from 'effect/ui/html';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';

export function galleryCharts<M>(h: Html.H<M>) {
  return {
    ...galleryAdvancedSeries(h),
    ...areaDemos((name) => AreaChart(h, { name })),
    ...lineDemos((name) => LineChart(h, { name })),
    ...pieDemos((name) => PieChart(h, { name })),
    ...radialDemos((name) => RadialChart(h, { name })),
    ...radarDemos((name) => RadarChart(h, { name })),
    ...barDemos((name) => BarChart(h, { name })),
    ...tooltipDemos((name) => TooltipChart(h, { name })),
  };
}
