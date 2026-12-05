import { variants } from '@repo/design-system/ui/radar-chart-variants';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const radarChartNames = [
  'chart-radar',
  'chart-radar-dots',
  'chart-radar-grid-circle-fill',
  'chart-radar-grid-circle-no-lines',
  'chart-radar-grid-circle',
  'chart-radar-grid-custom',
  'chart-radar-grid-fill',
  'chart-radar-grid-none',
  'chart-radar-icons',
  'chart-radar-label-custom',
  'chart-radar-legend',
  'chart-radar-lines-only',
  'chart-radar-multiple',
  'chart-radar-radius',
] as const;
export type RadarChartName = (typeof radarChartNames)[number];

export function radarDemos<T>(render: (name: RadarChartName) => T) {
  return {
    'chart-radar': () => render('chart-radar'),
    'chart-radar-dots': () => render('chart-radar-dots'),
    'chart-radar-grid-circle-fill': () => render('chart-radar-grid-circle-fill'),
    'chart-radar-grid-circle-no-lines': () => render('chart-radar-grid-circle-no-lines'),
    'chart-radar-grid-circle': () => render('chart-radar-grid-circle'),
    'chart-radar-grid-custom': () => render('chart-radar-grid-custom'),
    'chart-radar-grid-fill': () => render('chart-radar-grid-fill'),
    'chart-radar-grid-none': () => render('chart-radar-grid-none'),
    'chart-radar-icons': () => render('chart-radar-icons'),
    'chart-radar-label-custom': () => render('chart-radar-label-custom'),
    'chart-radar-legend': () => render('chart-radar-legend'),
    'chart-radar-lines-only': () => render('chart-radar-lines-only'),
    'chart-radar-multiple': () => render('chart-radar-multiple'),
    'chart-radar-radius': () => render('chart-radar-radius'),
  } satisfies Record<RadarChartName, () => T>;
}

export type RadarDatum = {
  readonly label: string;
  readonly values: Readonly<Record<string, number>>;
};
export type RadarSeries = {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly fillOpacity: number;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly dots: boolean;
  readonly dotRadius: number;
};
export type RadarChartOptions = {
  readonly width?: number;
  readonly height?: number;
  readonly data?: ReadonlyArray<RadarDatum>;
};
const RadarModel = Schema.Struct({ elapsed: Schema.Number });
export const radarMessages = { Frame: { elapsed: Schema.Number } } as const;
export const RadarMessage = UiSchema.TaggedEnum(radarMessages);
export const radarSpec = {
  name: 'DesignSystemRadarChart',
  props: Schema.Struct({
    name: Schema.Literals(radarChartNames),
    width: Schema.optional(Schema.Number),
    height: Schema.optional(Schema.Number),
    data: Schema.optional(
      Schema.Array(
        Schema.Struct({
          label: Schema.String,
          values: Schema.Record(Schema.String, Schema.Number),
        }),
      ),
    ),
  }),
  model: RadarModel,
  message: RadarMessage,
};
type RadarModelType = typeof RadarModel.Type;
export const radarBehavior = {
  init: (): RadarModelType => ({ elapsed: 0 }),
  update: {
    Frame: ({ model }: { model: RadarModelType }, { elapsed }: { elapsed: number }) => ({
      ...model,
      elapsed,
    }),
  },
};

type Point = { readonly x: number; readonly y: number };

function point(cx: number, cy: number, radius: number, angle: number): Point {
  const radians = ((angle - 90) * Math.PI) / 180;
  return { x: cx + Math.cos(radians) * radius, y: cy + Math.sin(radians) * radius };
}
function polygonPath(points: ReadonlyArray<Point>) {
  return points.length ? `M ${points.map(({ x, y }) => `${x},${y}`).join(' L ')} Z` : '';
}

/** Builds renderer-neutral radar geometry for the measured host box. */
export function radarChartGeometry(name: RadarChartName, options: RadarChartOptions = {}) {
  const variant = variants[name];
  const width = Math.max(1, options.width ?? variant.containerMaxHeight);
  const height = Math.max(1, options.height ?? Math.min(width, variant.containerMaxHeight));
  const { margin } = variant;
  const chartWidth = Math.max(1, width - margin.left - margin.right);
  const chartHeight = Math.max(1, height - margin.top - margin.bottom);
  const cx = margin.left + chartWidth / 2;
  const cy = margin.top + chartHeight / 2;
  const radius = Math.max(0, Math.min(chartWidth, chartHeight) / 2 - 5);
  const data = options.data ?? variant.data;
  const axisCount = Math.max(1, data.length);
  const angles = data.map((_, index) => (-360 * index) / axisCount);
  const dataMaximum = Math.max(
    1,
    ...data.flatMap((datum) => variant.series.map((item) => datum.values[item.key] ?? 0)),
  );
  const tickStep = dataMaximum > 300 ? 100 : 50;
  const maxValue = Math.ceil(dataMaximum / tickStep) * tickStep;
  const axes = data.map(({ label }, index) => {
    const p = point(cx, cy, radius, angles[index] ?? 0);
    let anchor: 'end' | 'middle' | 'start' = 'middle';
    if (p.x < cx - 1) {
      anchor = 'end';
    } else if (p.x > cx + 1) {
      anchor = 'start';
    }
    return {
      label,
      angle: (angles[index] ?? 0) + 90,
      x: p.x,
      y: p.y,
      anchor,
    };
  });
  const polygons = variant.series.map((item) => {
    const points = data.map((datum, index) =>
      point(
        cx,
        cy,
        (radius * Math.max(0, datum.values[item.key] ?? 0)) / maxValue,
        angles[index] ?? 0,
      ),
    );
    return {
      key: item.key,
      label: item.label,
      color: item.color,
      fillOpacity: item.fillOpacity,
      stroke: item.stroke,
      strokeWidth: item.strokeWidth,
      points,
      path: polygonPath(points),
      dots: item.dots
        ? points.map((p, index) => ({
            ...p,
            radius: item.dotRadius,
            value: data[index]?.values[item.key] ?? 0,
            label: data[index]?.label ?? '',
          }))
        : [],
    };
  });
  let ringRadii: Array<number> = [];
  if (variant.grid !== 'none') {
    ringRadii =
      variant.customRadius === undefined
        ? [0.25, 0.5, 0.75, 1].map((fraction) => radius * fraction)
        : [variant.customRadius];
  }
  const grids = ringRadii.map((r) => {
    const type: 'circle' | 'polygon' = variant.grid === 'circle' ? 'circle' : 'polygon';
    const points = variant.grid === 'circle' ? [] : angles.map((angle) => point(cx, cy, r, angle));
    const path = variant.grid === 'circle' ? undefined : polygonPath(points);
    return { radius: r, type, points, path };
  });
  const radialLines = variant.radialLines
    ? axes.map((axis) => ({ x1: cx, y1: cy, x2: axis.x, y2: axis.y }))
    : [];
  const labels = axes.map((axis, index) => ({
    text: axis.label,
    x: axis.x,
    y: axis.y,
    anchor: axis.anchor,
    valueText: variant.customLabels
      ? `${data[index]?.values['desktop'] ?? 0}/${data[index]?.values['mobile'] ?? 0}`
      : undefined,
    value: variant.customLabels ? data[index]?.values : undefined,
  }));
  return {
    name,
    title: variant.title,
    width,
    height,
    cx,
    cy,
    radius,
    containerMaxHeight: variant.containerMaxHeight,
    responsiveBounds: {
      minWidth: 1,
      maxWidth: variant.containerMaxHeight,
      minHeight: 1,
      maxHeight: variant.containerMaxHeight,
      aspectRatio: 1,
    },
    margin,
    chartBounds: { x: margin.left, y: margin.top, width: chartWidth, height: chartHeight },
    data,
    series: variant.series,
    maxValue,
    axes: variant.angleAxis ? axes : [],
    radiusAxis:
      variant.radiusAxisAngle === undefined
        ? undefined
        : {
            angle: variant.radiusAxisAngle,
            x1: cx,
            y1: cy,
            x2: point(cx, cy, radius, variant.radiusAxisAngle).x,
            y2: point(cx, cy, radius, variant.radiusAxisAngle).y,
          },
    polygons,
    grids,
    radialLines,
    labels: variant.angleAxis ? labels : [],
    legend: variant.legend
      ? variant.series.map(({ key, label, color }) => ({
          key,
          label,
          color,
          icon: key === 'desktop' ? 'ArrowDownFromLine' : 'ArrowUpFromLine',
        }))
      : [],
  };
}
/** @public */
export type RadarChartGeometry = ReturnType<typeof radarChartGeometry>;
