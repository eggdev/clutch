import type { BarName, LineName, AreaName } from '@repo/design-system/ui/classic-chart-names';
import type { PieChartName } from '@repo/design-system/ui/pie-chart';
import type { PieGeometryOptions } from '@repo/design-system/ui/pie-geometry';
import type {
  RadarChartName,
  RadarChartOptions as GeometryRadarChartOptions,
} from '@repo/design-system/ui/radar-chart';
import type {
  RadialChartName,
  RadialChartOptions as GeometryRadialChartOptions,
} from '@repo/design-system/ui/radial-chart';
import type { TooltipChartName } from '@repo/design-system/ui/tooltip-chart';

export type BarChartOptions = { readonly name: BarName };
export type PieChartOptions = { readonly name: PieChartName };
export type RadarChartOptions = GeometryRadarChartOptions & {
  readonly name: RadarChartName;
};

/** @public */
export type RadialChartOptions = GeometryRadialChartOptions & {
  readonly name: RadialChartName;
};

export type LineChartOptions = { readonly name: LineName };

export type AreaChartOptions = { readonly name: AreaName };

/** @public */
export type AdvancedPieChartOptions<Message = unknown> = PieGeometryOptions & {
  readonly size?: number;
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => Message;
  readonly center?: { readonly value?: string; readonly label?: string | undefined };
  readonly ariaLabel?: string;
};
/** @public */
export type AdvancedDonutChartOptions = AdvancedPieChartOptions;

export type TooltipChartOptions = { readonly name: TooltipChartName };
