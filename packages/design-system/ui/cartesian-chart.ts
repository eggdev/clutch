import { chartRows } from '@repo/design-system/ui/cartesian-data';
import type { Datum } from '@repo/design-system/ui/cartesian-data';
import type { ChartModel } from '@repo/design-system/ui/cartesian-model';
import { cardCopy, variants } from '@repo/design-system/ui/cartesian-variants';
import type { CartesianName } from '@repo/design-system/ui/cartesian-variants';
import { chartEase } from '@repo/design-system/ui/chart-motion';
import { makeTraces } from '@repo/design-system/ui/chart-traces';
import { tooltipChartTick } from '@repo/design-system/ui/tooltip-chart';

type Rect = { x: number; y: number; width: number; height: number };
type Corner = 'top' | 'bottom' | 'all';
function barPath(rect: Rect, radius: number, corner: Corner) {
  const { x, width: w } = rect;
  const y = Math.min(rect.y, rect.y + rect.height);
  const h = Math.abs(rect.height);
  if (radius === 0) {
    return `M ${x},${rect.y} h ${w} v ${rect.height} h ${-w} Z`;
  }
  const r = Math.min(radius, w / 2, h / 2);
  const top = corner === 'bottom' ? 0 : r;
  const bottom = corner === 'top' ? 0 : r;
  return `M ${x},${y + top} A ${top},${top},0,0,1,${x + top},${y} L ${x + w - top},${y} A ${top},${top},0,0,1,${x + w},${y + top} L ${x + w},${y + h - bottom} A ${bottom},${bottom},0,0,1,${x + w - bottom},${y + h} L ${x + bottom},${y + h} A ${bottom},${bottom},0,0,1,${x},${y + h - bottom} Z`;
}
type Tick = {
  text: string;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  dy: number;
  color: 'fg' | 'fgMuted' | 'bg' | string;
};
function tick(
  text: string,
  x: number,
  y: number,
  anchor: Tick['anchor'] = 'middle',
  dy = 0,
  color = 'fgMuted',
): Tick {
  return { text, x, y, anchor, dy, color };
}
const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
function categoryLabel(name: CartesianName, date: string) {
  if (name.startsWith('chart-tooltip')) {
    return tooltipChartTick(date);
  }
  if (name.endsWith('-interactive')) {
    return dateLabel.format(new Date(date));
  }
  return name === 'chart-bar-active' || name === 'chart-bar-mixed' ? date : date.slice(0, 3);
}
function visibleTicks(
  ticks: ReadonlyArray<Tick>,
  width: number,
  gap: number,
  measure: (text: string) => number,
) {
  let end = width;
  return ticks
    .toReversed()
    .flatMap((t, i) => {
      const half = measure(t.text) / 2;
      const x = i === 0 ? Math.min(t.x, end - half) : t.x;
      if (x - half < 0 || x + half > end) {
        return [];
      }
      end = x - half - gap;
      return [{ ...t, x }];
    })
    .toReversed();
}

export function chartCategories(name: CartesianName) {
  return chartRows(name, 'desktop').map((row) => categoryLabel(name, row.category));
}
function gridLevels(height: number, top: number, h: number) {
  const result = [];
  let leading = 0;
  for (const part of [0, 0.25, 0.5, 0.75, 1]) {
    const position = top + h * part;
    const center = part === 0 ? Math.max(12, position) : position;
    const visible = center - 12 >= leading && center + 12 <= height;
    if (visible) {
      leading = center + 17;
    }
    if (visible || part === 0 || part === 1) {
      result.push(part);
    }
  }
  return result;
}
/**
 * The top of recharts' nice five-tick domain from zero: the rough step
 * rounds up to a multiple of 5% of its decimal order (143 -> 150).
 */
function areaDomain(rows: ReadonlyArray<Datum>) {
  const highest = Math.max(
    ...rows.map((row) => row.values.reduce((total, v) => total + v.value, 0)),
  );
  const rough = highest / 4;
  const order = 10 ** (Math.floor(Math.log10(rough)) + 1);
  const unit = order === 10 ? 1 : order * 0.05;
  return Math.ceil(rough / unit) * unit * 4;
}
function cartesianMax(
  name: CartesianName,
  model: ChartModel,
  rows: ReadonlyArray<Datum>,
  interactive: boolean,
) {
  if (name.startsWith('chart-area') && interactive) {
    return areaDomain(rows);
  }
  if (interactive && model.series === 'mobile') {
    return 260;
  }
  return variants[name].max;
}

function makeBars(
  name: CartesianName,
  rows: ReadonlyArray<Datum>,
  config: (typeof variants)[CartesianName],
  line: boolean,
  horizontal: boolean,
  multiple: boolean,
  stacked: boolean,
  negative: boolean,
  band: number,
  barWidth: number,
  step: number,
  max: number,
  height: number,
  width: number,
  progress: number,
) {
  const h = Math.max(0, height - config.top - config.bottom);
  const w = Math.max(0, width - config.left - config.right);
  const baseline = negative ? config.top + h / 2 : config.top + h;
  if (line) {
    return [];
  }
  return rows.flatMap((row, index) =>
    row.values.map((value, j) => {
      const total = stacked && j > 0 ? (row.values[0]?.value ?? 0) : 0;
      const category = index * band + band * 0.1 + (multiple ? j * step : 0);
      const scaledHeight = h * (negative ? 0.5 : 1);
      const depth = (value.value / max) * scaledHeight * progress;
      const rect = horizontal
        ? {
            x: config.left,
            y: config.top + category,
            width: (value.value / max) * w * progress,
            height: barWidth,
          }
        : {
            x: config.left + category,
            y: baseline - (total / max) * scaledHeight - depth,
            width: barWidth,
            height: depth,
          };
      let corner: Corner = 'all';
      if (stacked) {
        corner = j === 0 ? 'bottom' : 'top';
      }
      return {
        ...rect,
        index,
        ...value,
        category: row.category,
        d: barPath(rect, config.radius, corner),
        highlighted: name === 'chart-bar-active' && index === 2,
      };
    }),
  );
}

function makeCategoryTicks(
  name: CartesianName,
  rows: ReadonlyArray<Datum>,
  line: boolean,
  horizontal: boolean,
  band: number,
  config: (typeof variants)[CartesianName],
  h: number,
  interactive: boolean,
) {
  return rows.map((row, i) => {
    const center = (i + (line ? 0 : 0.5)) * band;
    const label = categoryLabel(name, row.category);
    if (horizontal) {
      return tick(label, config.left - 16, config.top + center, 'end', 0.355);
    }
    const offset = interactive || line ? 14 : 16;
    return tick(label, config.left + center, config.top + h + offset, 'middle', 0.71);
  });
}

function makeBarLabels(name: CartesianName, bars: ReturnType<typeof makeBars>, negative: boolean) {
  if (name === 'chart-bar-label-custom') {
    // One label list per series, as the source draws them: every category
    // inside its bar, then every value beside it.
    return [
      ...bars.map((bar) =>
        tick(bar.category, bar.x + 8, bar.y + bar.height / 2, 'start', 0.355, 'bg'),
      ),
      ...bars.map((bar) =>
        tick(
          String(bar.value),
          bar.x + bar.width + 8,
          bar.y + bar.height / 2,
          'start',
          0.355,
          'fg',
        ),
      ),
    ];
  }
  return bars.flatMap((bar) => {
    if (name === 'chart-bar-label') {
      return [tick(String(bar.value), bar.x + bar.width / 2, bar.y - 12, 'middle', 0, 'fg')];
    }
    if (negative) {
      return [
        tick(
          bar.category,
          bar.x + bar.width / 2,
          bar.y + (bar.height < 0 ? 5 : -5),
          'middle',
          bar.height < 0 ? 0.71 : 0,
          bar.color,
        ),
      ];
    }
    return [];
  });
}

function makeAxes(
  name: CartesianName,
  negative: boolean,
  horizontal: boolean,
  categoryTicks: ReadonlyArray<Tick>,
  width: number,
  interactive: boolean,
  measure: (text: string) => number,
) {
  if (
    negative ||
    name === 'chart-bar-label-custom' ||
    name.endsWith('dots-colors') ||
    name === 'chart-line-label-custom'
  ) {
    return [];
  }
  return horizontal
    ? categoryTicks
    : visibleTicks(categoryTicks, width, interactive ? 32 : 5, measure);
}
function isStacked(name: CartesianName) {
  return name === 'chart-bar-stacked' || name.startsWith('chart-tooltip');
}
function gridParts(name: CartesianName, height: number, top: number, h: number) {
  if (variants[name].noGrid === true) {
    return [];
  }
  return name === 'chart-bar-label-custom' ? [0, 0.25, 0.5, 0.75, 1] : gridLevels(height, top, h);
}
export const rangeOptions = [
  { value: '90', label: 'Last 3 months' },
  { value: '30', label: 'Last 30 days' },
  { value: '7', label: 'Last 7 days' },
];
export function cartesianScene(
  name: CartesianName,
  model: ChartModel,
  measure = (s: string) => model.widths[s] ?? s.length * 6.8,
) {
  const config = variants[name];
  const rows = chartRows(name, model.series, model.range);
  const { width, height } = model;
  const interactive = name.endsWith('-interactive');
  const w = Math.max(0, width - config.left - config.right);
  const h = Math.max(0, height - config.top - config.bottom);
  const horizontal = config.horizontal === true;
  const area = name.startsWith('chart-area');
  const line = name.startsWith('chart-line') || area;
  const band = (horizontal ? h : w) / (line ? rows.length - 1 : rows.length);
  const multiple = name === 'chart-bar-multiple';
  const stacked = isStacked(name);
  const negative = name === 'chart-bar-negative';
  const groupGap = multiple && band * 0.8 > 4 ? 4 : 0;
  const available = multiple ? (band * 0.8 - groupGap) / 2 : band * 0.8;
  const barWidth = available > 1 ? Math.trunc(available) : Math.max(available, 0);
  const max = cartesianMax(name, model, rows, interactive);
  const progress = chartEase(model.elapsed / 400);
  const bars = makeBars(
    name,
    rows,
    config,
    line,
    horizontal,
    multiple,
    stacked,
    negative,
    band,
    barWidth,
    barWidth + groupGap,
    max,
    height,
    width,
    progress,
  );
  const categoryTicks = makeCategoryTicks(
    name,
    rows,
    line,
    horizontal,
    band,
    config,
    h,
    interactive,
  );
  let axes: ReadonlyArray<Tick> = makeAxes(
    name,
    negative,
    horizontal,
    categoryTicks,
    width,
    interactive,
    measure,
  );
  const labels = makeBarLabels(name, bars, negative);
  if (name === 'chart-area-axes') {
    axes = [
      ...axes,
      ...[0, 300, 600].map((n) =>
        tick(
          String(n),
          config.left - 14,
          Math.max(9, config.top + h * (1 - n / 600)),
          'end',
          0.355,
        ),
      ),
    ];
  }
  const traces = makeTraces(name, rows, model.hover, config.left, config.top, w, h, max);
  const levels = gridParts(name, height, config.top, h);
  const grid = levels.flatMap((part) => {
    if (name === 'chart-bar-label-custom') {
      const x = config.left + w * part;
      return [{ x1: x, y1: config.top, x2: x, y2: config.top + h }];
    }
    if (horizontal) {
      return [];
    }
    const y = config.top + h * part;
    return [{ x1: config.left, y1: y, x2: config.left + w, y2: y }];
  });
  return {
    name,
    title: config.title,
    config,
    rows,
    bars,
    axes,
    labels: model.elapsed >= (line ? 1500 : 400) ? [...labels, ...traces.labels] : [],
    line,
    area,
    range: model.range,
    rangeOpen: model.open,
    legend:
      name === 'chart-bar-stacked' ||
      ['chart-area-legend', 'chart-area-icons', 'chart-area-interactive'].includes(name),
    ...cardCopy(name, config),
    paths: traces.paths,
    dots: model.elapsed >= 1500 ? traces.dots : traces.dots.filter((d) => d.active),
    progress: chartEase(model.elapsed / 1500),
    grid,
    band,
    width,
    height,
    w,
    h,
    interactive,
    stacked,
    horizontal,
    focus: rows[model.hover],
    hover: model.hover,
    tip: model.tip,
    pointer: { x: model.x, y: model.y },
    series: model.series,
  };
}
export type CartesianScene = ReturnType<typeof cartesianScene>;
