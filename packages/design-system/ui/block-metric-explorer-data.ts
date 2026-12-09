import { rng } from '@repo/design-system/fixtures/random';
import { curveLinear, line } from 'd3-shape';

export const METRIC_WEEKS = 52;
export const METRIC_BLUE = 'oklch(0.707 0.165 254.6)';
export const METRIC_GOOD_INK = 'oklch(0.8 0.13 152)';
export const METRIC_WARN_INK = 'oklch(0.8 0.12 45)';
const MINUS = '−';

const TODAY = new Date(2026, 9, 31);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const LAST_WEEK = addDays(TODAY, -6);

export const METRIC_RANGES = [
  { value: '12', label: '12 weeks' },
  { value: '26', label: '26 weeks' },
  { value: '52', label: '52 weeks' },
] as const;

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

const fmtInt = (n: number) => `${n < 0 ? MINUS : ''}${intFmt.format(Math.abs(Math.round(n)))}`;
const fmtPct = (n: number, digits = 1) => `${n < 0 ? MINUS : ''}${Math.abs(n).toFixed(digits)}%`;
export const fmtSignedPct = (n: number, digits = 1) =>
  `${n < 0 ? MINUS : '+'}${Math.abs(n).toFixed(digits)}%`;
const fmtSignedInt = (n: number) =>
  `${n < 0 ? MINUS : '+'}${intFmt.format(Math.abs(Math.round(n)))}`;
export const fmtMonthDay = (d: Date) => monthDayFmt.format(d);
export const pctChange = (current: number, before: number) =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;

function walk(seed: number, from: number, to: number, wobble: number): ReadonlyArray<number> {
  const rand = rng(seed);
  let carry = 0;
  const raw = Array.from({ length: METRIC_WEEKS }, (_, i) => {
    carry = carry * 0.45 + (rand() - 0.5) * 2 * wobble;
    return from + ((to - from) * i) / (METRIC_WEEKS - 1) + carry * (to - from);
  });
  const lastRaw = raw[METRIC_WEEKS - 1] ?? to;
  const shift = to - lastRaw;
  return raw.map((v, i) => v + (shift * i) / (METRIC_WEEKS - 1));
}

const bookings = walk(41, 930, 1388, 0.06).map(Math.round);
const patients = walk(43, 168, 236, 0.07).map(Math.round);
const noShows = walk(47, 82, 66, 0.08).map(Math.round);
const noShowRate = noShows.map((n, i) => (n / (bookings[i] ?? 1)) * 100);

export type ExplorerMetric = {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  readonly values: ReadonlyArray<number>;
  readonly format: (n: number) => string;
  readonly diff: (n: number) => string;
  readonly goodWhenUp: boolean;
  readonly showPct: boolean;
};

export const EXPLORER_METRICS: ReadonlyArray<ExplorerMetric> = [
  {
    id: 'bookings',
    label: 'Bookings',
    title: 'Bookings by week',
    values: bookings,
    format: fmtInt,
    diff: fmtSignedInt,
    goodWhenUp: true,
    showPct: true,
  },
  {
    id: 'patients',
    label: 'New patients',
    title: 'New patients by week',
    values: patients,
    format: fmtInt,
    diff: fmtSignedInt,
    goodWhenUp: true,
    showPct: true,
  },
  {
    id: 'noshows',
    label: 'No-shows',
    title: 'No-shows by week',
    values: noShows,
    format: fmtInt,
    diff: fmtSignedInt,
    goodWhenUp: false,
    showPct: true,
  },
  {
    id: 'rate',
    label: 'No-show rate',
    title: 'No-show rate by week',
    values: noShowRate,
    format: (n) => fmtPct(n, 1),
    diff: (n) => `${n < 0 ? MINUS : '+'}${Math.abs(n).toFixed(1)} pts`,
    goodWhenUp: false,
    showPct: false,
  },
];

export const metricById = (id: string): ExplorerMetric =>
  EXPLORER_METRICS.find((m) => m.id === id) ??
  EXPLORER_METRICS[0] ?? {
    id: 'bookings',
    label: 'Bookings',
    title: 'Bookings by week',
    values: bookings,
    format: fmtInt,
    diff: fmtSignedInt,
    goodWhenUp: true,
    showPct: true,
  };

export const weekStart = (abs: number) => addDays(LAST_WEEK, -7 * (METRIC_WEEKS - 1 - abs));

export function evenTicks(min: number, max: number, count = 4): ReadonlyArray<number> {
  if (count <= 1) {
    return [min];
  }
  const span = max - min || 1;
  const rough = span / (count - 1);
  const mag = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / mag;
  let mult = 10;
  if (norm <= 1) {
    mult = 1;
  } else if (norm <= 2) {
    mult = 2;
  } else if (norm <= 5) {
    mult = 5;
  }
  const step = mult * mag;
  const lo = Math.floor(min / step) * step;
  const ticks: Array<number> = [];
  for (let t = lo; ticks.length < count + 2 && t <= max + step * 0.5; t += step) {
    ticks.push(Number(t.toFixed(6)));
  }
  return ticks.slice(0, count);
}

export function fitDomain(lo: number, hi: number) {
  const span = hi - lo || 1;
  const pad = span * 0.08;
  const min = lo - pad;
  const max = hi + pad;
  return {
    min,
    max,
    to: (v: number) => (v - min) / (max - min || 1),
  };
}

export function metricChartPaths(
  values: ReadonlyArray<number>,
  domainMin: number,
  domainMax: number,
  width: number,
  height: number,
) {
  const span = domainMax - domainMin || 1;
  const xOf = (i: number) => (values.length <= 1 ? 0 : (i / (values.length - 1)) * width);
  const yOf = (v: number) => ((domainMax - v) / span) * height;
  const data = [...values];
  const stroke =
    line<number>()
      .x((_, i) => xOf(i))
      .y((v) => yOf(v))
      .curve(curveLinear)(data) ?? '';
  return { stroke, xOf, yOf };
}
