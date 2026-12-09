import { describe, expect, test } from 'bun:test';

import type { BarChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import {
  barScene,
  barTooltip,
  fitText,
  locateBar,
  spacedTicks,
  stepBar,
} from '@repo/design-system/ui/cartesian-scene';
import {
  BAR_DRAW_MS,
  barChartProps,
  chartSummary,
  niceCeiling,
  valueDomain,
} from '@repo/design-system/ui/cartesian-state';
import { chartFrame } from '@repo/design-system/ui/chart-frame';

const months = [
  { month: 'Jan', desktop: 186, mobile: 80, change: 186 },
  { month: 'Feb', desktop: 305, mobile: 200, change: -207 },
  { month: 'Mar', desktop: 237, mobile: 120, change: 214 },
];
const desktopSeries = { key: 'desktop', label: 'Desktop', token: 'data-1' } as const;
const base: BarChartOptions<string> = {
  key: 'visits',
  title: 'Visits',
  data: months,
  xKey: 'month',
  series: [desktopSeries, { key: 'mobile', label: 'Mobile', token: 'data-2' }],
  emptyMessage: 'No visits',
};
const model = {
  width: 608,
  height: 336,
  x: 0,
  y: 0,
  widths: {},
  elapsed: BAR_DRAW_MS,
  hover: -1,
  tip: { width: 0, height: 0 },
};
const scene = (options: Partial<BarChartOptions<string>>, at = model) =>
  barScene(barChartProps({ ...base, ...options }, false), at);

describe('the value scale', () => {
  test('rounds the top up to a step of 5% of its order', () => {
    expect(niceCeiling(143)).toBe(160);
    expect(niceCeiling(305)).toBe(320);
    expect(niceCeiling(0)).toBe(0);
  });
  test('mirrors below zero, keeps an all-negative scale under it, and takes a fixed top', () => {
    expect(valueDomain([186, -207])).toEqual({ lo: -220, hi: 220 });
    expect(valueDomain([-40, -10])).toEqual({ lo: -40, hi: 0 });
    expect(valueDomain([10], 50)).toEqual({ lo: 0, hi: 50 });
    expect(valueDomain([])).toEqual({ lo: 0, hi: 1 });
  });
  test('a stacked scale reaches the tallest pile', () => {
    expect(barChartProps({ ...base, variant: 'stacked' }, false).hi).toBe(600);
  });
});

describe('bars', () => {
  test('grouped series share 80% of a band with a 4px gap', () => {
    const s = scene({});
    expect(s.band).toBe(200);
    const [desktop, mobile] = s.bars;
    expect(desktop?.width).toBe(78);
    expect((mobile?.x ?? 0) - (desktop?.x ?? 0)).toBe(82);
    expect(desktop?.token).toBe('data-1');
    expect(mobile?.token).toBe('data-2');
  });
  test('stacked series sit on the series before them', () => {
    const [desktop, mobile] = scene({ variant: 'stacked' }).bars;
    expect(mobile?.x).toBe(desktop?.x);
    expect((mobile?.y ?? 0) + (mobile?.height ?? 0)).toBeCloseTo(desktop?.y ?? 0);
  });
  test('a value below zero hangs from the zero line in the negative token', () => {
    const s = scene({
      series: [{ key: 'change', label: 'Change', token: 'data-1' }],
      negativeToken: 'data-3',
    });
    const feb = s.bars[1];
    expect(feb?.token).toBe('data-3');
    expect(feb?.y).toBeCloseTo(s.zero?.y1 ?? 0);
  });
  test('horizontal bars run from the category axis, with value labels after them', () => {
    const s = scene({ orientation: 'horizontal', valueLabels: true, series: [desktopSeries] });
    const jan = s.bars[0];
    expect(jan?.x).toBe(s.box.left);
    expect(s.texts.find((t) => t.text === '186')?.x).toBe((jan?.x ?? 0) + (jan?.width ?? 0) + 6);
    expect(s.texts.find((t) => t.text === 'Jan')?.anchor).toBe('end');
  });
  test('a row token colors its whole category', () => {
    const data = months.map((row, i) => ({ ...row, token: i === 1 ? 'data-5' : 'data-4' }));
    const s = scene({ data, colorKey: 'token', series: [desktopSeries] });
    expect(s.bars.map((bar) => bar.token)).toEqual(['data-4', 'data-5', 'data-4']);
  });
  test('the draw-in grows bars from zero unless motion is reduced', () => {
    const start = { ...model, elapsed: 0 };
    expect(scene({}, start).bars[0]?.height).toBe(0);
    const still = barScene(barChartProps(base, true), start);
    expect(still.bars[0]?.height).toBeGreaterThan(0);
  });
});

const measure = (s: string) => s.length * 7;
const tick = (x: number, value: string) => ({
  text: value,
  x,
  y: 0,
  anchor: 'middle' as const,
  dy: 0,
  tone: 'fg-muted' as const,
});

describe('text and gaps', () => {
  test('a missing value draws no bar and prints nothing', () => {
    const data = [
      { month: 'Jan', desktop: 186 },
      { month: 'Feb' },
      { month: 'Mar', desktop: 'n/a' },
    ];
    const props = barChartProps({ ...base, data, series: [desktopSeries] }, false);
    expect(props.rows.map((r) => r.values[0])).toEqual([186, null, null]);
    expect(barScene(props, model).bars).toHaveLength(1);
    expect(chartFrame({ ...base, data, series: [desktopSeries] }).table.rows[1]).toEqual([
      'Feb',
      '',
    ]);
  });
  test('a long category name is cut to its gutter, which stays under 40% of the width', () => {
    const data = [{ month: 'A very long category name for a phone', desktop: 4 }];
    const s = scene({ data, orientation: 'horizontal', series: [desktopSeries] });
    expect(s.box.left).toBeLessThanOrEqual(model.width * 0.4 + 12);
    expect(s.texts[0]?.text.endsWith('…')).toBe(true);
    expect(fitText('Short', 100, measure)).toBe('Short');
  });
  test('ticks past either edge or over the one before are dropped', () => {
    const kept = spacedTicks(
      [tick(5, 'Left'), tick(50, 'Mid'), tick(60, 'Near'), tick(98, 'Edge')],
      measure,
      100,
    );
    expect(kept.map((t) => t.text)).toEqual(['Mid']);
  });
  test('the summary reads one category in the singular and no series without "of"', () => {
    const one = barChartProps({ ...base, data: [months[0] ?? {}] }, false);
    expect(chartSummary(one, 'Bar chart')).toBe('Bar chart of Desktop, Mobile: 1 category, Jan.');
    expect(chartSummary({ ...one, series: [] }, 'Bar chart')).toBe('Bar chart: 1 category, Jan.');
  });
  test("the error state has a sentence even without the caller's message", () => {
    expect(chartFrame({ ...base, status: 'error' }).errorText).toBe('The chart did not load.');
    expect(chartFrame({ ...base, status: 'error', errorMessage: 'Offline.' }).errorText).toBe(
      'Offline.',
    );
  });
});

describe('hover', () => {
  test('a point finds its category and the plot edge finds none', () => {
    const props = barChartProps(base, false);
    expect(locateBar(props, model, 4 + 250, 100)).toBe(1);
    expect(locateBar(props, model, 1, 100)).toBe(-1);
  });
  test('the keys step through the categories and stop at the ends', () => {
    const s = scene({});
    expect(stepBar(s, 3, 1).index).toBe(0);
    expect(stepBar({ ...s, hover: 2 }, 3, 1).index).toBe(2);
  });
  test('the caller controls the hovered category', () => {
    const s = scene({ hoveredIndex: 2 });
    expect(s.focus?.heading).toBe('Mar');
    expect(s.cursor?.x).toBe(s.box.left + 2 * s.band);
    expect(barTooltip(s, { width: 140, height: 80 })?.right).toBe(true);
    expect(scene({ hoveredIndex: null }).focus).toBeUndefined();
  });
});

describe('the frame', () => {
  test('loading and error win over the data, and no data is empty', () => {
    expect(chartFrame({ ...base, status: 'loading' }).state).toBe('loading');
    expect(chartFrame({ ...base, status: 'error' }).state).toBe('error');
    expect(chartFrame({ ...base, data: [] }).state).toBe('empty');
    expect(chartFrame(base).state).toBe('ready');
  });
  test('the picker totals each series and shows only the active one', () => {
    const options = { ...base, activeSeries: 'mobile', onActiveSeriesChange: (key: string) => key };
    const frame = chartFrame(options);
    expect(frame.picker.map((c) => [c.label, c.total, c.active, c.onPress])).toEqual([
      ['Desktop', '728', false, 'desktop'],
      ['Mobile', '400', true, 'mobile'],
    ]);
    expect(barChartProps(options, false).series).toEqual([{ label: 'Mobile', token: 'data-2' }]);
  });
  test('the table and the summary read the rows with the caller formatters', () => {
    const options = {
      ...base,
      formatValue: (n: number) => `${n} visits`,
      labels: { category: 'Month' },
    };
    const frame = chartFrame(options);
    expect(frame.table.head).toEqual(['Month', 'Desktop', 'Mobile']);
    expect(frame.table.rows[0]).toEqual(['Jan', '186 visits', '80 visits']);
    expect(chartSummary(barChartProps(options, false), 'Bar chart')).toBe(
      'Bar chart of Desktop, Mobile: 3 categories, Jan to Mar.',
    );
  });
});
