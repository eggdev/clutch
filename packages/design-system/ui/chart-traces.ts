import type { CartesianName } from '@repo/design-system/ui/cartesian-variants';
import {
  area as makeArea,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStep,
  line,
} from 'd3-shape';

type Datum = {
  category: string;
  values: ReadonlyArray<{ label: string; value: number; color: string }>;
};
type Dot = {
  x: number;
  y: number;
  r: number;
  fill: string;
  stroke: string;
  kind: 'circle' | 'commit';
  active: boolean;
};
const palette = ['#5e6ad2', '#4851ad', '#33388a', '#1f2168', '#0e0947'];
const curves: Partial<Record<CartesianName, typeof curveNatural>> = {
  'chart-line-linear': curveLinear,
  'chart-line-step': curveStep,
  'chart-line-multiple': curveMonotoneX,
  'chart-line-interactive': curveMonotoneX,
};

function areaTraces(
  name: CartesianName,
  rows: ReadonlyArray<Datum>,
  hover: number,
  left: number,
  top: number,
  width: number,
  height: number,
  max: number,
) {
  const dots: Array<Dot> = [];
  const paths: Array<{
    d: string;
    stroke: string;
    length: number;
    fill?: string;
    opacity?: number;
    gradient?: boolean;
  }> = [];
  const gradient = name === 'chart-area-gradient' || name === 'chart-area-interactive';
  let curve = curveNatural;
  if (name === 'chart-area-linear') {
    curve = curveLinear;
  } else if (name === 'chart-area-step') {
    curve = curveStep;
  }
  const totals = rows.map(() => 0);
  for (const [j, series] of (rows[0]?.values ?? []).entries()) {
    const points = rows.map((row, i) => {
      const base = totals[i] ?? 0;
      const value = row.values[j]?.value ?? 0;
      totals[i] = base + value;
      const denominator =
        name === 'chart-area-stacked-expand'
          ? row.values.reduce((sum, item) => sum + item.value, 0)
          : max;
      return {
        x: left + (width * i) / (rows.length - 1),
        y: top + height * (1 - (base + value) / denominator),
        y0: top + height * (1 - base / denominator),
      };
    });
    const shape = makeArea<(typeof points)[number]>()
      .x((p) => p.x)
      .y0((p) => p.y0)
      .y1((p) => p.y)
      .curve(curve)(points);
    const edge = line<(typeof points)[number]>()
      .x((p) => p.x)
      .y((p) => p.y)
      .curve(curve)(points);
    if (shape && edge) {
      let opacity = 0.4;
      if (series.label === 'Other') {
        opacity = 0.1;
      } else if (name === 'chart-area-interactive') {
        opacity = 0.6;
      }
      paths.push(
        { d: shape, stroke: 'none', fill: series.color, gradient, opacity, length: width },
        { d: edge, stroke: series.color, length: width },
      );
    }
    const point = points[hover];
    if (point) {
      dots.push({
        x: point.x,
        y: point.y,
        r: 4,
        fill: series.color,
        stroke: 'transparent',
        active: true,
        kind: 'circle',
      });
    }
  }
  return { paths, dots, labels: [] };
}

function addLinePoint(
  name: CartesianName,
  row: Datum,
  value: { label: string; value: number; color: string },
  index: number,
  hover: number,
  x: number,
  y: number,
  showDots: boolean,
  dots: Array<Dot>,
  labels: Array<{
    text: string;
    x: number;
    y: number;
    anchor: 'middle';
    dy: number;
    color: string;
  }>,
) {
  const custom = name === 'chart-line-dots-custom';
  const fill = name === 'chart-line-dots-colors' ? (palette[index] ?? value.color) : value.color;
  if (showDots) {
    dots.push({
      x,
      y,
      fill,
      stroke: fill,
      r: name === 'chart-line-dots-colors' ? 5 : 3,
      kind: custom ? 'commit' : 'circle',
      active: false,
    });
  }
  if (index === hover) {
    dots.push({
      x,
      y,
      r: showDots && !custom && name !== 'chart-line-dots-colors' ? 6 : 4,
      fill: value.color,
      stroke: '#ffffff',
      kind: 'circle',
      active: true,
    });
  }
  if (name.includes('-label')) {
    labels.push({
      x,
      y: y - 12,
      text: name.endsWith('custom') ? row.category : String(value.value),
      anchor: 'middle',
      dy: 0,
      color: 'fg',
    });
  }
}

function lineTraces(
  name: CartesianName,
  rows: ReadonlyArray<Datum>,
  hover: number,
  left: number,
  top: number,
  width: number,
  height: number,
  max: number,
) {
  const dots: Array<Dot> = [];
  const labels: Array<{
    text: string;
    x: number;
    y: number;
    anchor: 'middle';
    dy: number;
    color: string;
  }> = [];
  const paths: Array<{
    d: string;
    stroke: string;
    length: number;
    fill?: string;
    opacity?: number;
    gradient?: boolean;
  }> = [];
  const showDots = name.includes('-dots') || name.includes('-label');
  for (const [series, meta] of (rows[0]?.values ?? []).entries()) {
    const points: Array<[number, number]> = [];
    for (const [i, row] of rows.entries()) {
      const val = row.values[series];
      if (!val) {
        continue;
      }
      const x = left + (i * width) / (rows.length - 1);
      const y = top + height * (1 - val.value / max);
      points.push([x, y]);
      addLinePoint(name, row, val, i, hover, x, y, showDots, dots, labels);
    }
    const d = line().curve(curves[name] ?? curveNatural)(points);
    let length = 0;
    for (const [i, point] of points.entries()) {
      const prev = points[i - 1];
      if (prev) {
        length += Math.hypot(point[0] - prev[0], point[1] - prev[1]);
      }
    }
    if (d) {
      paths.push({ d, stroke: meta.color, length });
    }
  }
  return { paths, labels, dots };
}

export function makeTraces(
  name: CartesianName,
  rows: ReadonlyArray<Datum>,
  hover: number,
  left: number,
  top: number,
  width: number,
  height: number,
  max: number,
) {
  if (name.startsWith('chart-area')) {
    return areaTraces(name, rows, hover, left, top, width, height, max);
  }
  if (name.startsWith('chart-line')) {
    return lineTraces(name, rows, hover, left, top, width, height, max);
  }
  return { paths: [], labels: [], dots: [] };
}

/** The outline of a dot, as one SVG path. The charts and the analytics blocks draw their marks with it. */
export function dotPath<D extends Pick<Dot, 'x' | 'y' | 'r' | 'kind'>>(dot: D) {
  const { x, y, r } = dot;
  const circle = `M ${x - r},${y} a ${r},${r} 0 1 0 ${2 * r},0 a ${r},${r} 0 1 0 ${-2 * r},0 Z`;
  return dot.kind === 'commit' ? `${circle} M ${x},${y - 9} v 6 M ${x},${y + 3} v 6` : circle;
}
