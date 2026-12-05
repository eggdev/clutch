import { describe, expect, test } from 'bun:test';

import {
  radialChartGeometry,
  radialChartNames,
  radialDemos,
  radialFocusCount,
  radialHit,
  radialTooltip,
} from '@repo/design-system/ui/radial-chart';

describe('radial chart geometry', () => {
  test('exports every radial variant with a typed demo factory', () => {
    const called: Array<string> = [];
    const demos = radialDemos((name) => {
      called.push(name);
      return name;
    });
    expect(Object.keys(demos)).toEqual([...radialChartNames]);
    for (const name of radialChartNames) {
      expect(demos[name]()).toBe(name);
    }
    expect(called).toEqual([...radialChartNames]);
  });

  test('keeps source radii, start/end angles, colors and sectors', () => {
    const geometry = radialChartGeometry('chart-radial-label');
    expect(geometry.sourceRadii).toEqual({ inner: 30, outer: 110 });
    expect(geometry.innerRadius).toBe(30);
    expect(geometry.outerRadius).toBe(110);
    expect(geometry.startAngle).toBe(-90);
    expect(geometry.endAngle).toBe(380);
    expect(geometry.arcs).toHaveLength(5);
    expect(geometry.arcs[0]).toMatchObject({ label: 'Chrome', color: '#5e6ad2', startAngle: -90 });
    expect(geometry.arcs[0]?.path).toContain('A 110,110');
    expect(geometry.labels).toHaveLength(5);
  });

  test('represents rings, rounded shapes, stack values and center labels', () => {
    expect(radialChartGeometry('chart-radial-grid').rings).toHaveLength(3);
    const text = radialChartGeometry('chart-radial-text');
    expect(text.rounded).toBe(true);
    expect(text.sourceRadii).toEqual({ inner: 80, outer: 90 });
    const stacked = radialChartGeometry('chart-radial-stacked');
    expect(stacked.series?.map((item) => item.value)).toEqual([570, 1260]);
    expect(stacked.centerLabel).toMatchObject({ value: 1830, text: 'Visitors' });
    expect(radialChartGeometry('chart-radial-shape').centerLabel?.value).toBe(1260);
  });

  test('scales geometry to responsive host dimensions and accepts host data', () => {
    const small = radialChartGeometry('chart-radial', { width: 125, height: 80 });
    expect(small).toMatchObject({
      width: 125,
      height: 80,
      cx: 62.5,
      cy: 40,
      innerRadius: 9.6,
      outerRadius: 35.2,
    });
    const custom = radialChartGeometry('chart-radial', {
      width: 200,
      data: [{ label: 'Custom', value: 1, color: 'tomato' }],
    });
    expect(custom.arcs).toHaveLength(1);
    expect(custom.arcs[0]).toMatchObject({
      label: 'Custom',
      value: 1,
      color: 'tomato',
      startAngle: 90,
      endAngle: -270,
    });
    expect(custom.arcs[0]?.path).toContain('A 88,88');
  });

  test('tracks radial stacked series independently for touch and tooltips', () => {
    const scene = radialChartGeometry('chart-radial-stacked');
    expect(radialFocusCount(scene)).toBe(2);
    expect(
      radialHit(
        scene,
        125 + Math.cos((-135 * Math.PI) / 180) * 84,
        125 + Math.sin((-135 * Math.PI) / 180) * 84,
      ),
    ).toBe(0);
    expect(
      radialHit(
        scene,
        125 + Math.cos((-135 * Math.PI) / 180) * 100,
        125 + Math.sin((-135 * Math.PI) / 180) * 100,
      ),
    ).toBe(1);
    expect(radialTooltip(scene, 0)).toMatchObject({ label: 'Mobile', value: 570 });
    expect(radialTooltip(scene, 1)).toMatchObject({ label: 'Desktop', value: 1260 });
  });
});
