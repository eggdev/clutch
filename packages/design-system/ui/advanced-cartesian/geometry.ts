import {
  chartMargins,
  dateValue,
  linearScale,
  timeDomain,
  timeScale,
  timeSeriesYDomain,
} from '@repo/design-system/ui/advanced-cartesian/scales';
import type { Domain, Margin } from '@repo/design-system/ui/advanced-cartesian/scales';
import { area as d3Area, line as d3Line, curveMonotoneX, curveNatural } from 'd3-shape';
import type { CurveFactory } from 'd3-shape';

export type Datum = Record<string, unknown>;
export type Point = {
  key: string;
  index: number;
  x: number;
  y: number;
  value: number | null;
  datum: Datum;
};
export type ChartGeometryOptions = {
  data: ReadonlyArray<Datum>;
  width: number;
  height: number;
  xKey?: string;
  valueKeys: ReadonlyArray<string>;
  margin?: Partial<Margin>;
  yDomain?: Domain;
  xDomain?: Readonly<[Date, Date]>;
  sample?: boolean;
};
export type ChartGeometry = ReturnType<typeof createChartGeometry>;

/** Decimation preserves source endpoint/bucket sampling and all selected series. */
export function decimateTimeSeries<T extends Datum>(
  data: Array<T>,
  maxPoints: number,
  valueKeys: Array<string> = [],
): Array<T> {
  const { length } = data;
  if (maxPoints >= length || maxPoints < 3) {
    return data;
  }
  const first = data[0];
  if (!first) {
    return data;
  }
  const getY = (point: T, index: number) => {
    if (valueKeys.length === 0) {
      for (const value of Object.values(point)) {
        if (typeof value === 'number') {
          return value;
        }
      }
      return index;
    }
    let count = 0;
    let sum = 0;
    for (const key of valueKeys) {
      const value = point[key];
      if (typeof value === 'number') {
        sum += value;
        count++;
      }
    }
    return count ? sum / count : index;
  };
  const sampled: Array<T> = [first];
  const bucketSize = (length - 2) / (maxPoints - 2);
  let previousIndex = 0;
  for (let i = 0; i < maxPoints - 2; i++) {
    const rangeStart = Math.floor((i + 1) * bucketSize) + 1;
    const rangeEnd = Math.min(Math.floor((i + 2) * bucketSize) + 1, length - 1);
    const nextStart = Math.floor((i + 2) * bucketSize) + 1;
    const nextEnd = Math.min(Math.floor((i + 3) * bucketSize) + 1, length);
    const nextCount = Math.max(0, nextEnd - nextStart);
    let avgX = length - 1;
    let avgY = getY(data[length - 1] ?? first, length - 1);
    if (nextCount > 0) {
      avgX = 0;
      avgY = 0;
      for (let j = nextStart; j < nextEnd; j++) {
        avgX += j;
        avgY += getY(data[j] ?? first, j);
      }
      avgX /= nextCount;
      avgY /= nextCount;
    }
    const anchorY = getY(data[previousIndex] ?? first, previousIndex);
    let bestArea = -1;
    let bestIndex = rangeStart;
    for (let j = rangeStart; j < rangeEnd; j++) {
      const area =
        Math.abs(
          (previousIndex - avgX) * (getY(data[j] ?? first, j) - anchorY) -
            (previousIndex - j) * (avgY - anchorY),
        ) * 0.5;
      if (area > bestArea) {
        bestArea = area;
        bestIndex = j;
      }
    }
    sampled.push(data[bestIndex] ?? first);
    previousIndex = bestIndex;
  }
  sampled.push(data[length - 1] ?? first);
  return sampled;
}

function maxRenderPointsForWidth(innerWidth: number) {
  return Math.max(64, Math.ceil(innerWidth * 1.5));
}

export function createChartGeometry(options: ChartGeometryOptions) {
  const xKey = options.xKey ?? 'date';
  const data = [...options.data];
  const { margin, innerWidth, innerHeight } = chartMargins(
    options.width,
    options.height,
    options.margin,
  );
  const xDomain = options.xDomain ?? timeDomain(data, xKey);
  const yValues = options.valueKeys.flatMap((key) =>
    data
      .map((datum) => datum[key])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v)),
  );
  const yDomain = options.yDomain ?? timeSeriesYDomain(yValues);
  const xScale = timeScale(xDomain, [0, innerWidth]);
  const yScale = linearScale(yDomain, [innerHeight, 0]);
  const renderData =
    options.sample === false
      ? data
      : decimateTimeSeries(data, maxRenderPointsForWidth(innerWidth), [...options.valueKeys]);
  const originalIndices = new Map(data.map((datum, index) => [datum, index]));
  const points = (dataKey: string): Array<Point> =>
    renderData.map((datum) => {
      const originalIndex = originalIndices.get(datum) ?? 0;
      const date = dateValue(datum[xKey]);
      const raw = datum[dataKey];
      const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
      return {
        key: date?.toISOString() ?? String(originalIndex),
        index: originalIndex,
        x: date ? xScale(date) : 0,
        y: value === null ? Number.NaN : yScale(value),
        value,
        datum,
      };
    });
  return {
    data,
    renderData,
    xKey,
    valueKeys: options.valueKeys,
    width: options.width,
    height: options.height,
    margin,
    innerWidth,
    innerHeight,
    xDomain,
    yDomain,
    xScale,
    yScale,
    points,
  };
}

const defaultLineCurve = curveNatural;
const defaultAreaCurve = curveMonotoneX;

export function linePath(
  points: ReadonlyArray<Point>,
  curve: CurveFactory = defaultLineCurve,
): string {
  return (
    d3Line<Point>()
      .defined((point) => point.value !== null && Number.isFinite(point.y))
      .x((point) => point.x)
      .y((point) => point.y)
      .curve(curve)([...points]) ?? ''
  );
}

export function areaPath(
  points: ReadonlyArray<Point>,
  baselineY: number,
  curve: CurveFactory = defaultAreaCurve,
): string {
  return (
    d3Area<Point>()
      .defined((point) => point.value !== null && Number.isFinite(point.y))
      .x((point) => point.x)
      .y0(baselineY)
      .y1((point) => point.y)
      .curve(curve)([...points]) ?? ''
  );
}

/** Area fill closes to the chart's lower y-domain edge by default. */
export function areaPathForScale(
  points: ReadonlyArray<Point>,
  yScale: (value: number) => number,
  baseline = 0,
  curve: CurveFactory = defaultAreaCurve,
) {
  return areaPath(points, yScale(baseline), curve);
}

export function nearestPoint<T extends Datum>(
  data: ReadonlyArray<T>,
  xKey: string,
  pixelX: number,
  xScale: (value: Date) => number,
  dataKey?: string,
) {
  let nearest: {
    datum: T;
    index: number;
    x: number;
    value: number | null;
    distance: number;
  } | null = null;
  for (const [index, datum] of data.entries()) {
    const date = dateValue(datum[xKey]);
    if (!date) {
      continue;
    }
    const x = xScale(date);
    const raw = dataKey ? datum[dataKey] : undefined;
    const candidate = {
      datum,
      index,
      x,
      value: typeof raw === 'number' && Number.isFinite(raw) ? raw : null,
      distance: Math.abs(x - pixelX),
    };
    if (!nearest || candidate.distance < nearest.distance) {
      nearest = candidate;
    }
  }
  return nearest;
}

/** Point identity is the source x date; interpolation follows keyed updates across reordered/changed datasets. */
export function interpolatePoints(
  from: ReadonlyArray<Point>,
  to: ReadonlyArray<Point>,
  progress: number,
): Array<Point> {
  const previous = new Map(from.map((point) => [point.key, point]));
  return to.map((target, index) => {
    const { value: targetValue, y: targetY } = target;
    const source = previous.get(target.key);
    if (source) {
      let y = source.y + (targetY - source.y) * progress;
      if (targetValue === null) {
        y = Number.NaN;
      } else if (source.value === null) {
        y = targetY;
      }
      return {
        ...target,
        x: source.x + (target.x - source.x) * progress,
        y,
      };
    }
    const neighbor =
      (index > 0 ? previous.get(to[index - 1]?.key ?? '') : undefined) ??
      (index + 1 < to.length ? previous.get(to[index + 1]?.key ?? '') : undefined) ??
      from[0];
    if (!neighbor) {
      return target;
    }
    return {
      ...target,
      x: neighbor.x + (target.x - neighbor.x) * progress,
      y: neighbor.y + (target.y - neighbor.y) * progress,
    };
  });
}

export function referenceBaseline(geometry: ChartGeometry, value = 0) {
  return { value, y: geometry.yScale(value), x1: 0, x2: geometry.innerWidth };
}
