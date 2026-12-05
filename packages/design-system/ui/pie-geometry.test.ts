import { describe, expect, test } from 'bun:test';

import {
  advancedPieData,
  advancedPieShuffleData,
  donutGeometry,
  pieGeometry,
  pieHit,
  pieTooltip,
} from '@repo/design-system/ui/pie-geometry';

describe('advanced pie and donut geometry', () => {
  test('builds source fixture slices in data order with values, colors, and complete-circle bounds', () => {
    const scene = pieGeometry({ data: advancedPieData, width: 200, height: 120 });
    expect(scene.arcs).toHaveLength(5);
    expect(scene.arcs[0]).toMatchObject({
      label: 'Chrome',
      value: 420,
      color: '#5e6ad2',
      startAngle: -Math.PI / 2,
    });
    expect(scene.arcs.at(-1)?.endAngle).toBeCloseTo(scene.startAngle + Math.PI * 2);
    expect(scene.arcs[0]?.path).toContain('A60,60');
  });

  test('supports donuts, angle direction, gaps, and rounded corner options', () => {
    const scene = donutGeometry({
      innerRadius: 24,
      outerRadius: 50,
      padAngle: 0.08,
      cornerRadius: 6,
      startAngle: 0,
      endAngle: -Math.PI * 2,
    });
    expect(scene).toMatchObject({
      innerRadius: 24,
      outerRadius: 50,
      padAngle: 0.08,
      cornerRadius: 6,
    });
    expect(scene.arcs[0]?.endAngle).toBeLessThan(scene.arcs[0]?.startAngle ?? 0);
    expect(scene.arcs[0]?.path).toContain('A50,50');
    expect(scene.arcs[0]?.cornerRadius).toBe(6);
  });

  test('creates inside/outside labels and legend entries and handles updated data', () => {
    const first = pieGeometry({ labels: 'inside', legend: true });
    const updated = pieGeometry({ data: advancedPieShuffleData, labels: 'outside', legend: true });
    expect(first.labels[0]?.anchor).toBe('middle');
    expect(first.legend.map(({ label }) => label)).toEqual(
      advancedPieData.map(({ label }) => label),
    );
    expect(updated.total).toBe(1030);
    expect(updated.arcs[0]?.value).toBe(250);
    expect(updated.labels[0]?.anchor).toBe('start');
  });

  test('hit tests slices and excludes donut holes and tooltip lookup is safe', () => {
    const pie = pieGeometry({ width: 200, height: 200 });
    expect(pieHit(pie, 100, 30)).toBe(0);
    expect(pieHit(pie, 100, 100)).toBe(0);
    const donut = donutGeometry({ width: 200, height: 200 });
    expect(pieHit(donut, 100, 100)).toBe(-1);
    expect(pieHit(donut, 100, 30)).toBe(0);
    expect(pieTooltip(donut, 0)).toMatchObject({ label: 'Chrome', value: 420, color: '#5e6ad2' });
    expect(pieTooltip(pie, 99)).toBeUndefined();
  });

  test('keeps empty, zero, and invalid values finite and clamps radii', () => {
    const empty = pieGeometry({ data: [] });
    expect(empty.arcs).toEqual([]);
    const zero = pieGeometry({
      data: [{ label: 'none', value: 0 }],
      innerRadius: 90,
      outerRadius: 20,
    });
    expect(zero.arcs[0]?.path).toBe('');
    expect(zero.innerRadius).toBe(20);
  });
});
