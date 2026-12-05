import { describe, expect, it } from 'bun:test';

import {
  areaPath,
  createChartGeometry,
  decimateTimeSeries,
  interpolatePoints,
  linePath,
  nearestPoint,
  referenceBaseline,
} from '@repo/design-system/ui/advanced-cartesian/geometry';
import { curveLinear } from 'd3-shape';

const data = [
  { date: '2025-01-01', value: 2 },
  { date: '2025-01-02', value: null },
  { date: '2025-01-03', value: 6 },
];

describe('advanced Cartesian geometry', () => {
  it('builds time and linear scales inside resolved margins', () => {
    const chart = createChartGeometry({
      data,
      width: 400,
      height: 240,
      valueKeys: ['value'],
      sample: false,
    });
    expect(chart.innerWidth).toBe(320);
    expect(chart.innerHeight).toBe(160);
    expect(chart.xScale(new Date('2025-01-01'))).toBe(0);
    expect(chart.xScale(new Date('2025-01-03'))).toBe(320);
    expect(chart.yScale(chart.yDomain[0])).toBe(160);
    expect(chart.xScale.invert(160).toISOString()).toBe('2025-01-02T00:00:00.000Z');
    expect(chart.yDomain[0]).toBe(0);
    expect(chart.yDomain[1]).toBeCloseTo(6.6);
  });

  it('keeps null gaps as separate path segments and closes area to the baseline', () => {
    const chart = createChartGeometry({
      data,
      width: 400,
      height: 240,
      valueKeys: ['value'],
      sample: false,
    });
    const points = chart.points('value');
    expect(linePath(points, curveLinear)).toContain('M0,');
    expect(linePath(points, curveLinear).match(/M/gu)).toHaveLength(2);
    expect(areaPath(points, chart.yScale(0), curveLinear).match(/M/gu)).toHaveLength(2);
    expect(referenceBaseline(chart)).toMatchObject({ value: 0, x1: 0, x2: 320 });
  });

  it('selects the nearest date and carries point identity through keyed interpolation', () => {
    const chart = createChartGeometry({
      data,
      width: 400,
      height: 240,
      valueKeys: ['value'],
      sample: false,
    });
    expect(nearestPoint(data, 'date', 170, chart.xScale)?.index).toBe(1);
    const from = chart.points('value');
    const to = from.map((point) => ({
      ...point,
      x: point.x + 20,
      y: Number.isFinite(point.y) ? point.y + 10 : point.y,
    }));
    expect(interpolatePoints(from, to, 0.5)[0]?.x).toBe(10);
    expect(interpolatePoints(from, to, 0.5)[0]?.key).toBe(from[0]?.key);
  });

  it('preserves the source largest-triangle sampling endpoints', () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ i, value: Math.sin(i / 5) }));
    const sampled = decimateTimeSeries(rows, 20, ['value']);
    expect(sampled).toHaveLength(20);
    expect(sampled[0]).toBe(rows[0]);
    expect(sampled.at(-1)).toBe(rows.at(-1));
  });
});
