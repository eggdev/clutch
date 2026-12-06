import { describe, expect, test } from 'bun:test';

import { chartTooltip } from '@repo/design-system/ui/cartesian-behavior';
import { cartesianScene } from '@repo/design-system/ui/cartesian-chart';
import type { ChartModel } from '@repo/design-system/ui/cartesian-model';
import {
  tooltipChartData,
  tooltipChartNames,
  tooltipChartTick,
  tooltipDemos,
} from '@repo/design-system/ui/tooltip-chart';
import type { TooltipChartName } from '@repo/design-system/ui/tooltip-chart';

const model: ChartModel = {
  width: 910,
  height: 512,
  x: 0,
  y: 0,
  range: 90,
  open: false,
  widths: {},
  elapsed: 400,
  series: 'desktop',
  hover: -1,
  tip: { width: 0, height: 0 },
};
const hovered = (name: TooltipChartName, hover: number) =>
  cartesianScene(name, { ...model, hover, x: 455, y: 256 });

describe('tooltip charts', () => {
  test('exports every source variant through typed demo factories', () => {
    const demos = tooltipDemos((name) => name);
    expect(Object.keys(demos)).toEqual([...tooltipChartNames]);
    for (const name of tooltipChartNames) {
      expect(demos[name]()).toBe(name);
    }
  });

  test.each([
    ['chart-tooltip-default', 'Tooltip - Default', 'Default tooltip with ChartTooltipContent.'],
    ['chart-tooltip-advanced', 'Tooltip - Advanced', 'Tooltip with custom formatter and total.'],
    ['chart-tooltip-formatter', 'Tooltip - Formatter', 'Tooltip with custom formatter .'],
    ['chart-tooltip-icons', 'Tooltip - Icons', 'Tooltip with icons.'],
    ['chart-tooltip-indicator-line', 'Tooltip - Line Indicator', 'Tooltip with line indicator.'],
    ['chart-tooltip-indicator-none', 'Tooltip - No Indicator', 'Tooltip with no indicator.'],
    [
      'chart-tooltip-label-custom',
      'Tooltip - Custom label',
      'Tooltip with custom label from chartConfig.',
    ],
    ['chart-tooltip-label-formatter', 'Tooltip - Label Formatter', 'Tooltip with label formatter.'],
    ['chart-tooltip-label-none', 'Tooltip - No Label', 'Tooltip with no label.'],
  ] as const)('%s draws the source stacked bars without grid or footer', (name, title, text) => {
    const scene = cartesianScene(name, model);
    expect(scene.title).toBe(title);
    expect(scene.description).toBe(text);
    expect(scene.footer).toBe(false);
    expect(scene.legend).toBe(false);
    expect(scene.grid).toEqual([]);
    expect(scene.axes.map((tick) => tick.text)).toEqual(
      tooltipChartData.map((row) => tooltipChartTick(row.date)),
    );
    // Recharts' nice domain for a 950 stack is 0 to 1000, inside 5px margins
    // above a 30px axis; bars fill 80% of each 150px band.
    const thursday = scene.bars.filter((bar) => bar.index === 4);
    expect(thursday.map((bar) => [bar.label, bar.value])).toEqual([
      ['Running', 600],
      ['Swimming', 350],
    ]);
    const plot = model.height - 40;
    expect(thursday[1]?.y).toBeCloseTo(5 + plot * 0.05);
    expect(thursday[0]?.x).toBe(5 + 4 * 150 + 15);
    expect(thursday[0]?.width).toBe(120);
  });

  test('the tooltip follows ChartTooltipContent options per variant', () => {
    const view = (name: TooltipChartName) => {
      const scene = hovered(name, 2);
      const tip = chartTooltip(scene);
      return {
        heading: tip?.heading,
        indicator: scene.indicator,
        values: tip?.row.values.map((v) => [v.label, v.value]),
      };
    };
    const values = [
      ['Running', 520],
      ['Swimming', 120],
    ];
    expect(view('chart-tooltip-default')).toEqual({
      heading: '2024-07-17',
      indicator: 'dot',
      values,
    });
    // The source accepts and ignores `formatter` and `labelFormatter`.
    expect(view('chart-tooltip-label-formatter').heading).toBe('2024-07-17');
    expect(view('chart-tooltip-formatter')).toEqual({
      heading: undefined,
      indicator: 'dot',
      values,
    });
    expect(view('chart-tooltip-advanced').heading).toBeUndefined();
    expect(view('chart-tooltip-icons').heading).toBeUndefined();
    expect(view('chart-tooltip-indicator-line').indicator).toBe('line');
    expect(view('chart-tooltip-indicator-none')).toMatchObject({
      heading: '2024-07-17',
      indicator: 'none',
    });
    expect(view('chart-tooltip-label-custom')).toMatchObject({
      heading: 'Activities',
      indicator: 'line',
    });
    expect(view('chart-tooltip-label-none')).toMatchObject({
      heading: undefined,
      indicator: 'none',
    });
    expect(hovered('chart-tooltip-advanced', 2).config.tooltipWidth).toBe(180);
  });

  test('the tooltip sits 10px right of the hovered band center', () => {
    const tip = chartTooltip(hovered('chart-tooltip-default', 2));
    expect(tip).toMatchObject({ x: 5 + 2.5 * 150, y: 256, right: false, bottom: false });
  });

  test('the tooltip flips left by its measured width, as recharts does', () => {
    const near = { ...model, hover: 4, x: 680, y: 256 };
    expect(chartTooltip(cartesianScene('chart-tooltip-default', near))?.right).toBe(false);
    const wide = { ...near, tip: { width: 220, height: 72 } };
    expect(chartTooltip(cartesianScene('chart-tooltip-default', wide))?.right).toBe(true);
  });
});
