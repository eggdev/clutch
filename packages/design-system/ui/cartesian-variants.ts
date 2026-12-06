import {
  areaChartNames,
  barChartNames,
  lineChartNames,
} from '@repo/design-system/ui/classic-chart-names';
import { tooltipChartNames } from '@repo/design-system/ui/tooltip-chart';
import type { TooltipChartName } from '@repo/design-system/ui/tooltip-chart';

export const cartesianNames = [
  ...barChartNames,
  ...lineChartNames,
  ...areaChartNames,
  ...tooltipChartNames,
] as const;
export type CartesianName = (typeof cartesianNames)[number];
type Variant = {
  title: string;
  max: number;
  radius: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  horizontal?: boolean;
  hideHeading?: boolean;
  cursor?: boolean;
  /** The tooltip's series marker, as `ChartTooltipContent`'s `indicator`. */
  indicator?: Indicator;
  /** A fixed tooltip heading in place of the hovered category (`labelKey`). */
  heading?: string;
  /** A fixed tooltip width in px (`className: "w-[…]"`). */
  tooltipWidth?: number;
  /** A card without grid lines (no `CartesianGrid`). */
  noGrid?: boolean;
  /** A card without the trend footer. */
  noFooter?: boolean;
  description?: string;
};
type Indicator = 'dot' | 'line' | 'dashed' | 'none';
const regular = { max: 320, radius: 8, left: 5, right: 5, top: 5, bottom: 35 };
const lineVariant = {
  title: 'Line Chart',
  max: 320,
  left: 12,
  right: 12,
  top: 0,
  bottom: 30,
  radius: 0,
  hideHeading: true,
};
function tooltipVariants(): Record<TooltipChartName, Variant> {
  const tooltip = { ...regular, max: 1000, radius: 4, noGrid: true, noFooter: true };
  const variant = (title: string, description: string, extra: Partial<Variant> = {}) => ({
    ...tooltip,
    title,
    description,
    ...extra,
  });
  return {
    'chart-tooltip-default': variant(
      'Tooltip - Default',
      'Default tooltip with ChartTooltipContent.',
    ),
    'chart-tooltip-advanced': variant(
      'Tooltip - Advanced',
      'Tooltip with custom formatter and total.',
      { hideHeading: true, tooltipWidth: 180 },
    ),
    'chart-tooltip-formatter': variant('Tooltip - Formatter', 'Tooltip with custom formatter .', {
      hideHeading: true,
    }),
    'chart-tooltip-icons': variant('Tooltip - Icons', 'Tooltip with icons.', {
      hideHeading: true,
    }),
    'chart-tooltip-indicator-line': variant(
      'Tooltip - Line Indicator',
      'Tooltip with line indicator.',
      { indicator: 'line' },
    ),
    'chart-tooltip-indicator-none': variant(
      'Tooltip - No Indicator',
      'Tooltip with no indicator.',
      { indicator: 'none' },
    ),
    'chart-tooltip-label-custom': variant(
      'Tooltip - Custom label',
      'Tooltip with custom label from chartConfig.',
      { heading: 'Activities', indicator: 'line' },
    ),
    'chart-tooltip-label-formatter': variant(
      'Tooltip - Label Formatter',
      'Tooltip with label formatter.',
    ),
    'chart-tooltip-label-none': variant('Tooltip - No Label', 'Tooltip with no label.', {
      hideHeading: true,
      indicator: 'none',
    }),
  };
}
export const variants: Record<CartesianName, Variant> = {
  'chart-area': { ...lineVariant, title: 'Area Chart', hideHeading: false },
  'chart-area-axes': {
    ...lineVariant,
    title: 'Area Chart - Axes',
    max: 600,
    left: 40,
    hideHeading: false,
  },
  'chart-area-gradient': {
    ...lineVariant,
    title: 'Area Chart - Gradient',
    max: 600,
    hideHeading: false,
  },
  'chart-area-icons': {
    ...lineVariant,
    title: 'Area Chart - Icons',
    max: 600,
    bottom: 66,
    hideHeading: false,
  },
  'chart-area-interactive': {
    ...lineVariant,
    title: 'Area Chart - Interactive',
    max: 600,
    left: 5,
    right: 5,
    top: 5,
    bottom: 63,
    hideHeading: false,
  },
  'chart-area-legend': {
    ...lineVariant,
    title: 'Area Chart - Legend',
    max: 600,
    bottom: 58,
    hideHeading: false,
  },
  'chart-area-linear': { ...lineVariant, title: 'Area Chart - Linear' },
  'chart-area-stacked': {
    ...lineVariant,
    title: 'Area Chart - Stacked',
    max: 600,
    hideHeading: false,
  },
  'chart-area-stacked-expand': {
    ...lineVariant,
    title: 'Area Chart - Stacked Expanded',
    max: 1,
    top: 12,
    hideHeading: false,
  },
  'chart-area-step': { ...lineVariant, title: 'Area Chart - Step' },
  'chart-line': { ...lineVariant, hideHeading: false },
  'chart-line-dots': { ...lineVariant, title: 'Line Chart - Dots' },
  'chart-line-dots-colors': {
    ...lineVariant,
    title: 'Line Chart - Dots Colors',
    top: 24,
    left: 24,
    right: 24,
    bottom: 0,
    max: 280,
  },
  'chart-line-dots-custom': { ...lineVariant, title: 'Line Chart - Custom Dots' },
  'chart-line-interactive': {
    ...lineVariant,
    title: 'Line Chart - Interactive',
    max: 380,
    tooltipWidth: 150,
    cursor: true,
    hideHeading: false,
  },
  'chart-line-label': { ...lineVariant, title: 'Line Chart - Label', top: 20, hideHeading: false },
  'chart-line-label-custom': {
    ...lineVariant,
    title: 'Line Chart - Custom Label',
    top: 24,
    left: 24,
    right: 24,
    bottom: 0,
    max: 280,
  },
  'chart-line-linear': { ...lineVariant, title: 'Line Chart - Linear' },
  'chart-line-multiple': { ...lineVariant, title: 'Line Chart - Multiple', hideHeading: false },
  'chart-line-step': { ...lineVariant, title: 'Line Chart - Step' },
  'chart-bar': { ...regular, title: 'Bar Chart' },
  'chart-bar-active': { ...regular, title: 'Bar Chart - Active', max: 280, hideHeading: true },
  'chart-bar-horizontal': {
    ...regular,
    title: 'Bar Chart - Horizontal',
    radius: 5,
    left: 40,
    right: 0,
    top: 0,
    bottom: 0,
    horizontal: true,
    hideHeading: true,
  },
  'chart-bar-interactive': {
    ...regular,
    title: 'Bar Chart - Interactive',
    max: 380,
    tooltipWidth: 150,
    radius: 0,
    left: 12,
    right: 12,
    top: 0,
    bottom: 30,
    cursor: true,
  },
  'chart-bar-label': {
    ...regular,
    title: 'Bar Chart - Label',
    left: 0,
    right: 0,
    top: 20,
    bottom: 30,
    hideHeading: true,
  },
  'chart-bar-label-custom': {
    ...regular,
    title: 'Bar Chart - Custom Label',
    radius: 4,
    indicator: 'line',
    left: 0,
    right: 16,
    top: 0,
    bottom: 0,
    horizontal: true,
  },
  'chart-bar-mixed': {
    ...regular,
    title: 'Bar Chart - Mixed',
    radius: 5,
    max: 280,
    left: 60,
    right: 0,
    top: 0,
    bottom: 0,
    horizontal: true,
    hideHeading: true,
  },
  'chart-bar-multiple': {
    ...regular,
    title: 'Bar Chart - Multiple',
    radius: 4,
    indicator: 'dashed',
  },
  'chart-bar-negative': {
    ...regular,
    title: 'Bar Chart - Negative',
    indicator: 'none',
    max: 300,
    radius: 0,
    bottom: 5,
    hideHeading: true,
  },
  'chart-bar-stacked': {
    ...regular,
    title: 'Bar Chart - Stacked + Legend',
    max: 600,
    radius: 4,
    bottom: 63,
    hideHeading: true,
    cursor: true,
  },
  ...tooltipVariants(),
};
export const palette = ['#5e6ad2', '#4851ad', '#33388a', '#1f2168', '#0e0947'] as const;
function areaDescription(name: CartesianName) {
  if (name === 'chart-area-stacked-expand') {
    return 'Showing total visitors for the last 6months';
  }
  return name.startsWith('chart-area')
    ? 'Showing total visitors for the last 6 months'
    : 'January - June 2024';
}
/** The card's copy and series styling, as each source example sets them. */
export function cardCopy(name: CartesianName, config: Variant) {
  const area = name.startsWith('chart-area');
  return {
    description: config.description ?? areaDescription(name),
    note: area ? 'January - June 2024' : 'Showing total visitors for the last 6 months',
    trend: 'Trending up by 5.2% this month',
    trendIcon: name !== 'chart-bar' && name !== 'chart-line' && name !== 'chart-area',
    footer: config.noFooter !== true,
    indicator: config.indicator ?? 'dot',
    // Recharts draws an Area edge at the SVG default of 1px; the Line
    // examples set strokeWidth 2.
    strokeWidth: area ? 1 : 2,
  };
}
