import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const radialChartNames = [
  'chart-radial',
  'chart-radial-grid',
  'chart-radial-label',
  'chart-radial-shape',
  'chart-radial-simple',
  'chart-radial-stacked',
  'chart-radial-text',
] as const;
export type RadialChartName = (typeof radialChartNames)[number];

const tooltipNames = new Set<RadialChartName>([
  'chart-radial',
  'chart-radial-grid',
  'chart-radial-label',
  'chart-radial-simple',
  'chart-radial-stacked',
]);
const RadialModel = Schema.Struct({ focused: Schema.Int });
export const radialMessages = {
  Focus: { index: Schema.Int },
  Escape: {},
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
} as const;
export const RadialMessage = UiSchema.TaggedEnum(radialMessages);
export const radialSpec = {
  name: 'DesignSystemRadialChart',
  props: Schema.Struct({
    name: Schema.Literals(radialChartNames),
    width: Schema.optional(Schema.Number),
    height: Schema.optional(Schema.Number),
    data: Schema.optional(
      Schema.Array(
        Schema.Struct({ label: Schema.String, value: Schema.Number, color: Schema.String }),
      ),
    ),
  }),
  model: RadialModel,
  message: RadialMessage,
};
type RadialModelType = typeof RadialModel.Type;
export const radialBehavior = {
  init: (): RadialModelType => ({ focused: -1 }),
  update: {
    Focus: ({ model }: { model: RadialModelType }, { index }: { index: number }) => ({
      ...model,
      focused: index,
    }),
    Escape: ({ model }: { model: RadialModelType }) => ({ ...model, focused: -1 }),
    Touched: ({ model }: { model: RadialModelType }) => model,
    Located: ({ model }: { model: RadialModelType }) => model,
  },
};
export const radialHasTooltip = (name: RadialChartName) => tooltipNames.has(name);

export function radialDemos<T>(renderer: (name: RadialChartName) => T) {
  return {
    'chart-radial': () => renderer('chart-radial'),
    'chart-radial-grid': () => renderer('chart-radial-grid'),
    'chart-radial-label': () => renderer('chart-radial-label'),
    'chart-radial-shape': () => renderer('chart-radial-shape'),
    'chart-radial-simple': () => renderer('chart-radial-simple'),
    'chart-radial-stacked': () => renderer('chart-radial-stacked'),
    'chart-radial-text': () => renderer('chart-radial-text'),
  } satisfies Record<RadialChartName, () => T>;
}

/** @public */
export type RadialDatum = {
  readonly label: string;
  readonly value: number;
  readonly color: string;
};
/** @public */
export type RadialSeries = {
  readonly label: string;
  readonly value: number;
  readonly color: string;
};
export type RadialChartOptions = {
  readonly width?: number;
  readonly height?: number;
  readonly data?: ReadonlyArray<RadialDatum>;
};
type Variant = {
  title: string;
  startAngle: number;
  endAngle: number;
  innerRadius: number;
  outerRadius: number;
  data: ReadonlyArray<RadialDatum>;
  series?: ReadonlyArray<RadialSeries>;
  grid?: boolean;
  labels?: boolean;
  centerLabel?: boolean;
  rounded?: number;
  responsiveMax: number;
};

const colors = ['#5e6ad2', '#4851ad', '#33388a', '#1f2168', '#0e0947'] as const;
const radialData = [
  { label: 'Chrome', value: 275, color: colors[0] },
  { label: 'Safari', value: 200, color: colors[1] },
  { label: 'Firefox', value: 187, color: colors[2] },
  { label: 'Edge', value: 173, color: colors[3] },
  { label: 'Other', value: 90, color: colors[4] },
] as const satisfies ReadonlyArray<RadialDatum>;

const variants: Record<RadialChartName, Variant> = {
  'chart-radial': {
    title: 'Radial Chart',
    startAngle: 90,
    endAngle: -270,
    innerRadius: 30,
    outerRadius: 110,
    data: radialData,
    responsiveMax: 250,
  },
  'chart-radial-grid': {
    title: 'Radial Chart - Grid',
    startAngle: 90,
    endAngle: -270,
    innerRadius: 30,
    outerRadius: 100,
    data: radialData,
    grid: true,
    responsiveMax: 250,
  },
  'chart-radial-label': {
    title: 'Radial Chart - Label',
    startAngle: -90,
    endAngle: 380,
    innerRadius: 30,
    outerRadius: 110,
    data: radialData,
    labels: true,
    responsiveMax: 250,
  },
  'chart-radial-shape': {
    title: 'Radial Chart - Shape',
    startAngle: 90,
    endAngle: 100,
    innerRadius: 65,
    outerRadius: 95,
    data: [{ label: 'Safari', value: 1260, color: '#4851ad' }],
    grid: true,
    centerLabel: true,
    responsiveMax: 250,
  },
  'chart-radial-simple': {
    title: 'Radial Chart',
    startAngle: 90,
    endAngle: -270,
    innerRadius: 30,
    outerRadius: 110,
    data: radialData,
    responsiveMax: 250,
  },
  'chart-radial-stacked': {
    title: 'Radial Chart - Stacked',
    startAngle: 90,
    endAngle: 180,
    innerRadius: 80,
    outerRadius: 110,
    data: [{ label: 'January', value: 1830, color: '#5e6ad2' }],
    series: [
      { label: 'Mobile', value: 570, color: '#4851ad' },
      { label: 'Desktop', value: 1260, color: '#5e6ad2' },
    ],
    centerLabel: true,
    rounded: 5,
    responsiveMax: 250,
  },
  'chart-radial-text': {
    title: 'Radial Chart - Text',
    startAngle: 0,
    endAngle: 250,
    innerRadius: 80,
    outerRadius: 90,
    data: [{ label: 'Safari', value: 200, color: '#4851ad' }],
    grid: true,
    centerLabel: true,
    rounded: 10,
    responsiveMax: 250,
  },
};

type Point = { readonly x: number; readonly y: number };
function polar(cx: number, cy: number, radius: number, angle: number): Point {
  const radians = (-angle * Math.PI) / 180;
  return { x: cx + Math.cos(radians) * radius, y: cy + Math.sin(radians) * radius };
}
function arcPath(cx: number, cy: number, inner: number, outer: number, start: number, end: number) {
  const delta = end - start;
  if (Math.abs(delta) < 0.001) {
    return '';
  }
  const sweep = delta > 0 ? 0 : 1;
  if (Math.abs(delta) >= 359.999) {
    const middle = start + delta / 2;
    const first = polar(cx, cy, outer, start);
    const halfway = polar(cx, cy, outer, middle);
    const innerFirst = polar(cx, cy, inner, start);
    const innerHalfway = polar(cx, cy, inner, middle);
    const reverseSweep = sweep === 0 ? 1 : 0;
    return `M ${first.x},${first.y} A ${outer},${outer},0,0,${sweep},${halfway.x},${halfway.y} A ${outer},${outer},0,0,${sweep},${first.x},${first.y} L ${innerFirst.x},${innerFirst.y} A ${inner},${inner},0,0,${reverseSweep},${innerHalfway.x},${innerHalfway.y} A ${inner},${inner},0,0,${reverseSweep},${innerFirst.x},${innerFirst.y} Z`;
  }
  const large = Math.abs(delta) > 180 ? 1 : 0;
  const a = polar(cx, cy, outer, start);
  const b = polar(cx, cy, outer, end);
  const c = polar(cx, cy, inner, end);
  const d = polar(cx, cy, inner, start);
  return `M ${a.x},${a.y} A ${outer},${outer},0,${large},${sweep},${b.x},${b.y} L ${c.x},${c.y} A ${inner},${inner},0,${large},${sweep ? 0 : 1},${d.x},${d.y} Z`;
}

/** Builds renderer-neutral radial geometry. Width and height are the measured host box. */
export function radialChartGeometry(name: RadialChartName, options: RadialChartOptions = {}) {
  const variant = variants[name];
  const width = Math.max(1, options.width ?? variant.responsiveMax);
  const height = Math.max(1, options.height ?? width);
  const scale = Math.min(width, height, variant.responsiveMax) / variant.responsiveMax;
  const cx = width / 2;
  const cy = height / 2;
  const innerRadius = variant.innerRadius * scale;
  const outerRadius = variant.outerRadius * scale;
  const data = options.data ?? variant.data;
  const total = data.reduce((sum, datum) => sum + Math.max(0, datum.value), 0);
  let angle = variant.startAngle;
  const arcs = data.map((datum) => {
    const startAngle = angle;
    angle +=
      total > 0 ? (Math.max(0, datum.value) / total) * (variant.endAngle - variant.startAngle) : 0;
    const endAngle = angle;
    const middleAngle = (startAngle + endAngle) / 2;
    return {
      label: datum.label,
      value: datum.value,
      color: datum.color,
      startAngle,
      endAngle,
      innerRadius,
      outerRadius,
      rounded: (variant.rounded ?? 0) * scale,
      path: arcPath(cx, cy, innerRadius, outerRadius, startAngle, endAngle),
      labelPoint: polar(cx, cy, (innerRadius + outerRadius) / 2, middleAngle),
    };
  });
  const rings = variant.grid
    ? [innerRadius, (innerRadius + outerRadius) / 2, outerRadius].map((radius) => ({
        radius,
        cx,
        cy,
      }))
    : [];
  const series = variant.series?.map((item) => ({ ...item, value: item.value, color: item.color }));
  return {
    name,
    title: variant.title,
    width,
    height,
    cx,
    cy,
    responsiveMax: variant.responsiveMax,
    sourceRadii: { inner: variant.innerRadius, outer: variant.outerRadius },
    innerRadius,
    outerRadius,
    startAngle: variant.startAngle,
    endAngle: variant.endAngle,
    arcs,
    rings,
    labels: variant.labels
      ? arcs.map((arc) => ({
          text: arc.label,
          x: arc.labelPoint.x,
          y: arc.labelPoint.y,
          color: arc.color,
        }))
      : [],
    series,
    rounded: variant.rounded !== undefined,
    centerLabel: variant.centerLabel
      ? {
          value: series
            ? series.reduce((sum, item) => sum + item.value, 0)
            : data.reduce((sum, item) => sum + item.value, 0),
          text: 'Visitors',
          x: cx,
          y: cy,
        }
      : undefined,
  };
}
export type RadialChartGeometry = ReturnType<typeof radialChartGeometry>;

function radialSeriesIndex(scene: RadialChartGeometry, radius: number) {
  if (!scene.series || scene.series.length <= 1) {
    return 0;
  }
  return radius < scene.innerRadius + (scene.outerRadius - scene.innerRadius) * 0.38 ? 0 : 1;
}

export function radialHit(scene: RadialChartGeometry, x: number, y: number) {
  const dx = x - scene.cx;
  const dy = y - scene.cy;
  const radius = Math.hypot(dx, dy);
  const angle = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const arcIndex = scene.arcs.findIndex((arc) => {
    if (radius < arc.innerRadius || radius > arc.outerRadius) {
      return false;
    }
    const sweep = arc.endAngle - arc.startAngle;
    const delta =
      sweep >= 0
        ? (((angle - arc.startAngle) % 360) + 360) % 360
        : (((arc.startAngle - angle) % 360) + 360) % 360;
    return delta <= Math.abs(sweep) + 0.001;
  });
  if (arcIndex === -1) {
    return -1;
  }
  return arcIndex * (scene.series?.length ?? 1) + radialSeriesIndex(scene, radius);
}

export function radialFocusCount(scene: RadialChartGeometry) {
  return scene.arcs.length * (scene.series?.length ?? 1);
}

export function radialTooltip(scene: RadialChartGeometry, focused: number) {
  const seriesCount = scene.series?.length ?? 1;
  const arc = scene.arcs[Math.floor(focused / seriesCount)];
  if (!arc) {
    return;
  }
  const seriesIndex = focused % seriesCount;
  const radius =
    scene.series && seriesCount > 1
      ? scene.innerRadius +
        (scene.outerRadius - scene.innerRadius) * (seriesIndex === 0 ? 0.15 : 0.68)
      : (scene.innerRadius + scene.outerRadius) / 2;
  const angle = (arc.startAngle + arc.endAngle) / 2;
  const point = polar(scene.cx, scene.cy, radius, angle);
  const series = seriesCount > 1 ? scene.series?.[seriesIndex] : undefined;
  return {
    label: series?.label ?? arc.label,
    value: series?.value ?? arc.value,
    color: series?.color ?? arc.color,
    x: point.x,
    y: point.y,
    right: point.x + 95 > scene.width - 5,
    bottom: point.y + 38 > scene.height - 5,
  };
}
