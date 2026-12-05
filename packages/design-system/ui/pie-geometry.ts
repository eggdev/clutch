import { arc as d3Arc } from 'd3-shape';

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
const mod = (value: number, divisor: number) => ((value % divisor) + divisor) % divisor;

/** Renderer-neutral geometry for pie and donut charts. */
export type PieDatum = {
  readonly label: string;
  readonly value: number;
  readonly color?: string;
};

export type PieGeometryOptions = {
  readonly width?: number;
  readonly height?: number;
  readonly innerRadius?: number;
  readonly outerRadius?: number;
  /** Angles are in radians, with zero at 3 o'clock and positive clockwise. */
  readonly startAngle?: number;
  readonly endAngle?: number;
  readonly padAngle?: number;
  readonly cornerRadius?: number;
  readonly data?: ReadonlyArray<PieDatum>;
  readonly colors?: ReadonlyArray<string>;
  readonly labels?: 'none' | 'inside' | 'outside';
  readonly legend?: boolean;
};

export type PiePoint = { readonly x: number; readonly y: number };
/** @public */
export type PieArc = {
  readonly index: number;
  readonly label: string;
  readonly value: number;
  readonly color: string;
  readonly startAngle: number;
  readonly endAngle: number;
  readonly innerRadius: number;
  readonly outerRadius: number;
  readonly cornerRadius: number;
  readonly path: string;
  readonly centroid: PiePoint;
  readonly labelPoint: PiePoint;
};

const defaultPieColors = ['#5e6ad2', '#4851ad', '#33388a', '#1f2168', '#0e0947'] as const;
export const advancedPieData = [
  { label: 'Chrome', value: 420, color: defaultPieColors[0] },
  { label: 'Safari', value: 260, color: defaultPieColors[1] },
  { label: 'Firefox', value: 180, color: defaultPieColors[2] },
  { label: 'Edge', value: 120, color: defaultPieColors[3] },
  { label: 'Other', value: 60, color: defaultPieColors[4] },
] as const satisfies ReadonlyArray<PieDatum>;
export const advancedPieShuffleData = [
  { label: 'Chrome', value: 250, color: defaultPieColors[0] },
  { label: 'Safari', value: 340, color: defaultPieColors[1] },
  { label: 'Firefox', value: 90, color: defaultPieColors[2] },
  { label: 'Edge', value: 210, color: defaultPieColors[3] },
  { label: 'Other', value: 140, color: defaultPieColors[4] },
] as const satisfies ReadonlyArray<PieDatum>;

function polar(cx: number, cy: number, radius: number, angle: number): PiePoint {
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
}

function labelAnchor(
  labels: PieGeometryOptions['labels'],
  right: boolean,
): 'middle' | 'start' | 'end' {
  if (labels === 'inside') {
    return 'middle';
  }
  return right ? 'start' : 'end';
}

function pathFor(
  inner: number,
  outer: number,
  start: number,
  end: number,
  gap: number,
  corner: number,
) {
  if (!(outer > inner) || Math.abs(end - start) < 1e-10) {
    return '';
  }
  return (
    d3Arc<{ readonly cx: number; readonly cy: number }>()
      .innerRadius(inner)
      .outerRadius(outer)
      .cornerRadius(corner)
      .padAngle(gap)
      // d3 arc angles start at 12 o'clock; options use mathematical angles.
      .startAngle(start + Math.PI / 2)
      .endAngle(end + Math.PI / 2)({ cx: 0, cy: 0 }) ?? ''
  );
}

/** Computes pie/donut slices, gaps, rounded-corner metadata, labels and legend data. */
export function pieGeometry(options: PieGeometryOptions = {}) {
  const width = Math.max(0, options.width ?? 250);
  const height = Math.max(0, options.height ?? width);
  const cx = width / 2;
  const cy = height / 2;
  const maxRadius = Math.max(0, Math.min(width, height) / 2);
  const outerRadius = clamp(options.outerRadius ?? maxRadius, 0, maxRadius);
  const innerRadius = clamp(options.innerRadius ?? 0, 0, outerRadius);
  const startAngle = options.startAngle ?? -Math.PI / 2;
  const endAngle = options.endAngle ?? startAngle + Math.PI * 2;
  const padAngle = Math.max(0, options.padAngle ?? 0);
  const cornerRadius = clamp(options.cornerRadius ?? 0, 0, (outerRadius - innerRadius) / 2);
  const data = options.data ?? advancedPieData;
  const total = data.reduce(
    (sum, item) => sum + (Number.isFinite(item.value) && item.value > 0 ? item.value : 0),
    0,
  );
  const span = endAngle - startAngle;
  let cursor = startAngle;
  const arcs: Array<PieArc> = data.map((item, index) => {
    const value = Number.isFinite(item.value) && item.value > 0 ? item.value : 0;
    const rawEnd = cursor + (total ? (span * value) / total : 0);
    const halfGap = Math.min(padAngle / 2, Math.abs(rawEnd - cursor) / 2);
    const sign = Math.sign(span) || 1;
    const visibleStart = cursor + sign * halfGap;
    const visibleEnd = rawEnd - sign * halfGap;
    const mid = (cursor + rawEnd) / 2;
    const color =
      item.color ??
      options.colors?.[index % (options.colors.length || 1)] ??
      defaultPieColors[index % defaultPieColors.length] ??
      defaultPieColors[0];
    cursor = rawEnd;
    return {
      index,
      label: item.label,
      value: item.value,
      color,
      startAngle: cursor,
      endAngle: rawEnd,
      innerRadius,
      outerRadius,
      cornerRadius,
      path: pathFor(innerRadius, outerRadius, visibleStart, visibleEnd, 0, cornerRadius),
      centroid: polar(cx, cy, (innerRadius + outerRadius) / 2, mid),
      labelPoint: polar(
        cx,
        cy,
        options.labels === 'inside' ? (innerRadius + outerRadius) / 2 : outerRadius + 14,
        mid,
      ),
    };
  });
  // Preserve angular bounds used for hit testing, separately from the padded visible path.
  let angle = startAngle;
  const boundedArcs = arcs.map((arc) => {
    const start = angle;
    angle += total ? (span * Math.max(0, arc.value)) / total : 0;
    return { ...arc, startAngle: start, endAngle: angle };
  });
  const labels =
    (options.labels ?? 'none') === 'none'
      ? []
      : boundedArcs.map((arc) => ({
          index: arc.index,
          text: arc.label,
          value: arc.value,
          color: arc.color,
          x: arc.labelPoint.x,
          y: arc.labelPoint.y,
          anchor: labelAnchor(options.labels, arc.labelPoint.x >= cx),
        }));
  const legend = options.legend
    ? boundedArcs.map(({ index, label, value, color }) => ({ index, label, value, color }))
    : [];
  return {
    width,
    height,
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    padAngle,
    cornerRadius,
    total,
    arcs: boundedArcs,
    labels,
    legend,
  };
}
export type PieGeometry = ReturnType<typeof pieGeometry>;

/** Donut geometry is the same slice model with a nonzero inner radius by default. */
export function donutGeometry(options: PieGeometryOptions = {}) {
  const outer =
    options.outerRadius ??
    Math.min(options.width ?? 250, options.height ?? options.width ?? 250) / 2;
  return pieGeometry({
    ...options,
    outerRadius: outer,
    innerRadius: options.innerRadius ?? outer * 0.56,
  });
}
/** @public */
export type DonutGeometry = ReturnType<typeof donutGeometry>;

export function pieHit(scene: PieGeometry, x: number, y: number) {
  const radius = Math.hypot(x - scene.cx, y - scene.cy);
  if (radius < scene.innerRadius || radius > scene.outerRadius) {
    return -1;
  }
  const angle = Math.atan2(y - scene.cy, x - scene.cx);
  return scene.arcs.findIndex((arc) => {
    const sweep = arc.endAngle - arc.startAngle;
    const delta =
      sweep >= 0
        ? mod(angle - arc.startAngle, Math.PI * 2)
        : mod(arc.startAngle - angle, Math.PI * 2);
    return delta <= Math.abs(sweep) + 1e-9;
  });
}
export function pieTooltip(scene: PieGeometry, index: number) {
  const arc = scene.arcs[index];
  return arc
    ? { label: arc.label, value: arc.value, color: arc.color, x: arc.centroid.x, y: arc.centroid.y }
    : undefined;
}
