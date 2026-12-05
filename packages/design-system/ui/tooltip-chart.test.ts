import { describe, expect, test } from 'bun:test';

import {
  tooltipChartData,
  tooltipChartDateLabel,
  tooltipChartFullDate,
  tooltipChartNames,
  tooltipChartPresentation,
  tooltipDemos,
} from '@repo/design-system/ui/tooltip-chart';

describe('tooltip chart presentations', () => {
  test('exports every source variant through typed demo factories', () => {
    const called: Array<string> = [];
    const demos = tooltipDemos((name) => {
      called.push(name);
      return name;
    });
    expect(Object.keys(demos)).toEqual([...tooltipChartNames]);
    for (const name of tooltipChartNames) {
      expect(demos[name]()).toBe(name);
    }
    expect(called).toEqual([...tooltipChartNames]);
  });

  test.each([
    ['chart-tooltip-default', 'Tooltip - Default'],
    ['chart-tooltip-advanced', 'Tooltip - Advanced'],
    ['chart-tooltip-formatter', 'Tooltip - Formatter'],
    ['chart-tooltip-icons', 'Tooltip - Icons'],
    ['chart-tooltip-indicator-line', 'Tooltip - Line Indicator'],
    ['chart-tooltip-indicator-none', 'Tooltip - No Indicator'],
    ['chart-tooltip-label-custom', 'Tooltip - Custom label'],
    ['chart-tooltip-label-formatter', 'Tooltip - Label Formatter'],
    ['chart-tooltip-label-none', 'Tooltip - No Label'],
  ] as const)('%s retains exact source data and labels', (name, title) => {
    const presentation = tooltipChartPresentation(name, 2);
    expect(presentation.title).toBe(title);
    expect(presentation.data).toEqual([
      { date: '2024-07-15', running: 450, swimming: 300 },
      { date: '2024-07-16', running: 380, swimming: 420 },
      { date: '2024-07-17', running: 520, swimming: 120 },
      { date: '2024-07-18', running: 140, swimming: 550 },
      { date: '2024-07-19', running: 600, swimming: 350 },
      { date: '2024-07-20', running: 480, swimming: 400 },
    ]);
    expect(presentation.rows.map(({ label, value }) => [label, value])).toEqual([
      ['Running', 520],
      ['Swimming', 120],
    ]);
    expect(presentation.tickLabel).toBe('Wed');
    expect(presentation.margins).toEqual({
      top: 5,
      right: 5,
      bottom: 5,
      left: 5,
      xAxisTickMargin: 10,
    });
    expect(presentation.domain).toEqual({
      x: tooltipChartData.map(({ date }) => date),
      y: [0, 600],
    });
  });

  test('preserves label, formatter, icon, total, and indicator rules', () => {
    expect(tooltipChartDateLabel('2024-07-15')).toBe('Mon');
    expect(tooltipChartFullDate('2024-07-15')).toBe('July 15, 2024');
    expect(tooltipChartPresentation('chart-tooltip-default').label).toBe('2024-07-15');
    expect(tooltipChartPresentation('chart-tooltip-label-custom').label).toBe('Activities');
    expect(tooltipChartPresentation('chart-tooltip-label-formatter').label).toBe('July 15, 2024');
    expect(tooltipChartPresentation('chart-tooltip-label-none').label).toBeUndefined();
    expect(tooltipChartPresentation('chart-tooltip-formatter').rows[0]).toMatchObject({
      label: 'Running',
      value: 450,
    });
    expect(tooltipChartPresentation('chart-tooltip-formatter').valueFormat).toBe('kcal');
    expect(tooltipChartPresentation('chart-tooltip-advanced')).toMatchObject({
      total: 750,
      valueFormat: 'kcal',
    });
    expect(tooltipChartPresentation('chart-tooltip-icons').rows.map((row) => row.icon)).toEqual([
      'Footprints',
      'Waves',
    ]);
    expect(tooltipChartPresentation('chart-tooltip-indicator-line').indicator).toBe('line');
    expect(tooltipChartPresentation('chart-tooltip-indicator-none').indicator).toBe('none');
    expect(tooltipChartPresentation('chart-tooltip-default').indicator).toBe('dot');
  });
});
