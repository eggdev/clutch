import {
  areaChartNames,
  barChartNames,
  lineChartNames,
} from '@repo/design-system/ui/classic-chart-names';

export const cartesianNames = [...barChartNames, ...lineChartNames, ...areaChartNames] as const;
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
};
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
  'chart-bar-multiple': { ...regular, title: 'Bar Chart - Multiple', radius: 4 },
  'chart-bar-negative': {
    ...regular,
    title: 'Bar Chart - Negative',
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
};
export const palette = ['#5e6ad2', '#4851ad', '#33388a', '#1f2168', '#0e0947'] as const;
