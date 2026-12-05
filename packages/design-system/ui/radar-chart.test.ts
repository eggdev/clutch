import { describe, expect, test } from 'bun:test';

import {
  radarChartGeometry,
  radarChartNames,
  radarDemos,
} from '@repo/design-system/ui/radar-chart';

describe('radar chart geometry', () => {
  test('exports every source variant through typed demo factories', () => {
    const called: Array<string> = [];
    const demos = radarDemos((name) => {
      called.push(name);
      return name;
    });
    expect(Object.keys(demos)).toEqual([...radarChartNames]);
    for (const name of radarChartNames) {
      expect(demos[name]()).toBe(name);
    }
    expect(called).toEqual([...radarChartNames]);
  });

  test('preserves variant titles, source data, labels, icons and series styling', () => {
    const standard = radarChartGeometry('chart-radar');
    expect(standard.title).toBe('Radar Chart');
    expect(standard.data.map((row) => row.label)).toEqual([
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
    ]);
    expect(standard.data[0]?.values).toEqual({ desktop: 186 });
    expect(standard.polygons[0]).toMatchObject({
      color: 'var(--chart-1)',
      fillOpacity: 0.6,
      stroke: 'var(--chart-1)',
    });
    expect(radarChartGeometry('chart-radar-grid-circle-fill').polygons[0]?.fillOpacity).toBe(0.5);
    expect(
      radarChartGeometry('chart-radar-lines-only').polygons.map((item) => [
        item.fillOpacity,
        item.strokeWidth,
      ]),
    ).toEqual([
      [0, 2],
      [0, 2],
    ]);
    const icons = radarChartGeometry('chart-radar-icons');
    expect(icons.legend).toEqual([
      { key: 'desktop', label: 'Desktop', color: 'var(--chart-1)', icon: 'ArrowDownFromLine' },
      { key: 'mobile', label: 'Mobile', color: 'var(--chart-2)', icon: 'ArrowUpFromLine' },
    ]);
    expect(icons.series.map((item) => item.label)).toEqual(['Desktop', 'Mobile']);
  });

  test('returns polygon geometry, radial axes, circular grids, and radius axis metadata', () => {
    const standard = radarChartGeometry('chart-radar');
    expect(standard.axes).toHaveLength(6);
    expect(standard.axes[0]).toMatchObject({ label: 'January', x: 125, y: 10 });
    expect(standard.polygons[0]?.points).toHaveLength(6);
    expect(standard.polygons[0]?.path).toContain(' L ');
    expect(standard.maxValue).toBe(400);
    expect(radarChartGeometry('chart-radar-lines-only').maxValue).toBe(250);
    expect(standard.grids).toHaveLength(4);
    expect(standard.radialLines).toHaveLength(6);
    const circles = radarChartGeometry('chart-radar-grid-circle');
    expect(circles.grids.every((grid) => grid.type === 'circle')).toBe(true);
    expect(radarChartGeometry('chart-radar-grid-circle-no-lines').radialLines).toHaveLength(0);
    expect(radarChartGeometry('chart-radar-grid-none').grids).toHaveLength(0);
    expect(radarChartGeometry('chart-radar-grid-custom').grids[0]?.radius).toBe(90);
    expect(radarChartGeometry('chart-radar-radius').radiusAxis?.angle).toBe(60);
  });

  test('captures custom value labels and exact chart margins and responsive bounds', () => {
    const custom = radarChartGeometry('chart-radar-label-custom');
    expect(custom.margin).toEqual({ top: 10, right: 10, bottom: 10, left: 10 });
    expect(custom.labels[0]).toMatchObject({
      text: 'January',
      valueText: '186/80',
      value: { desktop: 186, mobile: 80 },
    });
    expect(custom.responsiveBounds).toMatchObject({
      minWidth: 1,
      maxWidth: 250,
      minHeight: 1,
      maxHeight: 250,
      aspectRatio: 1,
    });
    expect(radarChartGeometry('chart-radar-legend').margin).toEqual({
      top: -40,
      right: 0,
      bottom: -10,
      left: 0,
    });
    const small = radarChartGeometry('chart-radar', { width: 100, height: 80 });
    expect(small).toMatchObject({ width: 100, height: 80, cx: 50, cy: 40, radius: 30 });
    expect(small.chartBounds).toEqual({ x: 5, y: 5, width: 90, height: 70 });
  });
});
