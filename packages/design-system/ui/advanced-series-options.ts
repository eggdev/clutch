import type { AdvancedSeries } from '@repo/design-system/ui/advanced-cartesian/advanced-series-options';
import type { Datum } from '@repo/design-system/ui/advanced-cartesian/geometry';

export type AdvancedSeriesChartOptions<M = never> = {
  readonly data: ReadonlyArray<Datum>;
  readonly series: ReadonlyArray<AdvancedSeries>;
  readonly xKey: string;
  readonly area?: boolean;
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => M | undefined;
  readonly width?: number;
  readonly height?: number;
};
