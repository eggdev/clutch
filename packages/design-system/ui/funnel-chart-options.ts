import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** One gradient stop for a funnel stage fill. */
export type FunnelGradientStop = {
  readonly offset: number;
  readonly color: string;
};

/** One stage in a conversion funnel. */
export type FunnelStage = {
  readonly label: string;
  readonly value: number;
  readonly color?: string;
  readonly displayValue?: string;
  readonly gradient?: ReadonlyArray<FunnelGradientStop>;
};

/**
 * Shared public options for `FunnelChart` on web and native.
 * @public
 */
export type FunnelChartOptions = {
  readonly title: string;
  readonly data: ReadonlyArray<FunnelStage>;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly edges?: 'curved' | 'straight';
  readonly gap?: number;
  readonly grid?: boolean;
  readonly striped?: boolean;
  readonly showPercentage?: boolean;
  readonly labelAlign?: 'center' | 'start';
  readonly labelLayout?: 'spread' | 'grouped';
  readonly hoveredIndex?: number | null;
};

/** Dark Linear funnel stage ramp. */
export const FUNNEL_PALETTE = ['#5e6ad2', '#525ec4', '#4851ad', '#3e4696', '#343b7f'] as const;

export const funnelDemoDatasets = {
  base: [
    { label: 'Visits', value: 12_000 },
    { label: 'Signups', value: 7400 },
    { label: 'Trials', value: 4100 },
    { label: 'Paid', value: 1900 },
    { label: 'Renewed', value: 1100 },
  ],
  shuffle: [
    { label: 'Visits', value: 9000 },
    { label: 'Signups', value: 3200 },
    { label: 'Trials', value: 2600 },
    { label: 'Paid', value: 800 },
    { label: 'Renewed', value: 300 },
  ],
} as const satisfies Record<string, ReadonlyArray<FunnelStage>>;

export const funnelDemoKeys = ['base', 'shuffle'] as const;
export type FunnelDemoKey = (typeof funnelDemoKeys)[number];

export const funnelGradientStages: ReadonlyArray<FunnelStage> = [
  {
    label: 'Leads',
    value: 800,
    gradient: [
      { offset: 0, color: '#8b5cf6' },
      { offset: 1, color: '#3b82f6' },
    ],
  },
  { label: 'Calls', value: 520, color: '#34d399' },
  { label: 'Offers', value: 300, color: '#fbbf24' },
  { label: 'Won', value: 140, displayValue: '140 deals', color: '#5e6ad2' },
];

export const FunnelPropsSchema = Schema.Struct({
  title: Schema.String,
  orientation: Schema.Literals(['horizontal', 'vertical']),
  edges: Schema.Literals(['curved', 'straight']),
  gap: Schema.Number,
  grid: Schema.Boolean,
  striped: Schema.Boolean,
  showPercentage: Schema.Boolean,
  labelAlign: Schema.Literals(['center', 'start']),
  labelLayout: Schema.Literals(['spread', 'grouped']),
  data: Schema.Array(
    Schema.Struct({
      label: Schema.String,
      value: Schema.Number,
      color: Schema.String,
      displayValue: Schema.NullOr(Schema.String),
      gradient: Schema.Array(
        Schema.Struct({
          offset: Schema.Number,
          color: Schema.String,
        }),
      ),
    }),
  ),
});

export type FunnelProps = typeof FunnelPropsSchema.Type;

export function funnelProps(options: FunnelChartOptions): FunnelProps {
  return {
    title: options.title,
    orientation: options.orientation ?? 'horizontal',
    edges: options.edges ?? 'curved',
    gap: options.gap ?? 4,
    grid: options.grid ?? false,
    striped: options.striped ?? false,
    showPercentage: options.showPercentage ?? true,
    labelAlign: options.labelAlign ?? 'center',
    labelLayout: options.labelLayout ?? 'spread',
    data: options.data.map((stage, i) => ({
      label: stage.label,
      value: stage.value,
      color: stage.color ?? FUNNEL_PALETTE[i % FUNNEL_PALETTE.length] ?? '#5e6ad2',
      displayValue: stage.displayValue ?? null,
      gradient: stage.gradient ? stage.gradient.map((s) => ({ ...s })) : [],
    })),
  };
}

export const funnelMessages = {
  Resized: { width: Schema.Number, height: Schema.Number },
  HoveredStage: { index: Schema.Number },
} as const;

export const FunnelMessage = UiSchema.TaggedEnum(funnelMessages);

export const funnelSpec = {
  name: 'DesignSystemFunnelChart',
  props: FunnelPropsSchema,
  model: Schema.Struct({
    width: Schema.Number,
    height: Schema.Number,
    hoveredStage: Schema.Number,
  }),
  message: FunnelMessage,
} as const;

export const funnelBehavior = {
  init: () => ({ width: 520, height: 220, hoveredStage: -1 }),
  update: {
    Resized: (
      $: {
        readonly model: { readonly width: number; readonly height: number };
        readonly evolve: (patch: { readonly width?: number; readonly height?: number }) => unknown;
      },
      { width, height }: { readonly width: number; readonly height: number },
    ) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredStage: (
      $: { readonly evolve: (patch: { readonly hoveredStage?: number }) => unknown },
      { index }: { readonly index: number },
    ) => $.evolve({ hoveredStage: index }),
  },
} as const;
