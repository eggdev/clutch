export type RangeId = '7' | '30' | '90';

export const DASHBOARD_RANGES: ReadonlyArray<{
  readonly value: RangeId;
  readonly label: string;
  readonly days: number;
}> = [
  { value: '7', label: '7 days', days: 7 },
  { value: '30', label: '30 days', days: 30 },
  { value: '90', label: '90 days', days: 90 },
];

export type DashboardMetric = {
  readonly id: string;
  readonly label: string;
  readonly noun: string;
  readonly unit: string;
  readonly agg: 'sum' | 'mean';
  readonly good: 'up' | 'down';
  readonly days: ReadonlyArray<number>;
};

export const DASHBOARD_BLUE = 'oklch(0.707 0.165 254.6)';
export const DASHBOARD_MUTED_LINE = 'oklch(0.65 0.02 250 / 0.6)';

const MINUS = '−';
const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneFmt = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const weekdayMonthDayFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
});

export const fmtInt = (n: number): string =>
  `${n < 0 ? MINUS : ''}${intFmt.format(Math.abs(Math.round(n)))}`;

export const fmtOne = (n: number): string => `${n < 0 ? MINUS : ''}${oneFmt.format(Math.abs(n))}`;

export const fmtPct = (n: number, digits = 1): string =>
  `${n < 0 ? MINUS : ''}${Math.abs(n).toFixed(digits)}%`;

export const fmtMonthDay = (d: Date): string => monthDayFmt.format(d);
export const fmtWeekdayMonthDay = (d: Date): string => weekdayMonthDayFmt.format(d);

const addDays = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const DASHBOARD_TODAY = new Date(2026, 9, 31);

export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

const pctChange = (current: number, before: number): number =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;

const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const CLINIC_WEEK = [0.92, 1.01, 1.05, 1.07, 1.03, 0.98, 0.93] as const;

const dailySeries = (o: {
  readonly seed: number;
  readonly length: number;
  readonly end: Date;
  readonly base: number;
  readonly trend: number;
  readonly noise: number;
}): ReadonlyArray<number> => {
  const rand = rng(o.seed);
  const out: Array<number> = [];
  for (let i = 0; i < o.length; i++) {
    const day = addDays(o.end, i - (o.length - 1));
    const growth = 1 + o.trend * (i / Math.max(1, o.length - 1));
    const wobble = 1 + (rand() + rand() - 1) * o.noise;
    out.push(o.base * growth * (CLINIC_WEEK[day.getDay()] ?? 1) * wobble);
  }
  return out;
};

const fitWindows = (
  series: ReadonlyArray<number>,
  window: number,
  totals: { readonly current: number; readonly before: number },
): ReadonlyArray<number> => {
  const n = series.length;
  const sliceSum = (from: number, to: number) => series.slice(from, to).reduce((a, b) => a + b, 0);
  const a = totals.current / sliceSum(n - window, n);
  const b = totals.before / sliceSum(n - 2 * window, n - window);
  return series.map((v, i) => (i >= n - window ? v * a : v * b));
};

const HISTORY = 180;

const build = (
  seed: number,
  base: number,
  trend: number,
  noise: number,
  totals: { readonly current: number; readonly before: number },
): ReadonlyArray<number> =>
  fitWindows(
    dailySeries({ seed, length: HISTORY, end: DASHBOARD_TODAY, base, trend, noise }),
    30,
    totals,
  );

export const DASHBOARD_METRICS: ReadonlyArray<DashboardMetric> = [
  {
    id: 'bookings',
    label: 'Bookings',
    noun: 'Bookings',
    unit: '',
    agg: 'sum',
    good: 'up',
    days: build(11, 175, 0.34, 0.1, { current: 5661, before: 5661 / 1.081 }),
  },
  {
    id: 'patients',
    label: 'New patients',
    noun: 'New patients',
    unit: '',
    agg: 'sum',
    good: 'up',
    days: build(23, 33, 0.28, 0.12, { current: 1082, before: 1082 / 1.07 }),
  },
  {
    id: 'noshows',
    label: 'No-shows',
    noun: 'No-shows',
    unit: '',
    agg: 'sum',
    good: 'down',
    days: build(37, 9.5, -0.1, 0.22, { current: 276, before: 276 / 0.928 }),
  },
  {
    id: 'wait',
    label: 'Average wait',
    noun: 'Average wait',
    unit: 'min',
    agg: 'mean',
    good: 'down',
    days: build(41, 8.6, -0.08, 0.1, { current: 8.4 * 30, before: (8.4 * 30) / 0.936 }),
  },
];

export const DASHBOARD_CLINICS = [
  { name: 'Harbour Street', share: 0.3 },
  { name: 'Mill Lane', share: 0.25 },
  { name: 'Northgate', share: 0.2 },
  { name: 'Orchard Road', share: 0.15 },
  { name: 'The Quay', share: 0.1 },
] as const;

export const DASHBOARD_CHANNELS = [
  { name: 'Booking page', share: 0.52 },
  { name: 'Phone', share: 0.24 },
  { name: 'Front desk', share: 0.13 },
  { name: 'Reminder link', share: 0.07 },
  { name: 'Sent by a doctor', share: 0.04 },
] as const;

const sumNums = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0);

export type MetricWindow = {
  readonly days: number;
  readonly dates: ReadonlyArray<Date>;
  readonly current: ReadonlyArray<number>;
  readonly before: ReadonlyArray<number>;
  readonly total: number;
  readonly totalBefore: number;
  readonly pct: number;
};

export const windowOf = (metric: DashboardMetric, days: number): MetricWindow => {
  const n = metric.days.length;
  const current = metric.days.slice(n - days);
  const before = metric.days.slice(n - 2 * days, n - days);
  const agg = (xs: ReadonlyArray<number>) =>
    metric.agg === 'sum' ? sumNums(xs) : sumNums(xs) / Math.max(1, xs.length);
  const total = agg(current);
  const totalBefore = agg(before);
  return {
    days,
    dates: current.map((_, i) => addDays(DASHBOARD_TODAY, i - (days - 1))),
    current,
    before,
    total,
    totalBefore,
    pct: pctChange(total, totalBefore),
  };
};

export const formatMetricTotal = (metric: DashboardMetric, value: number): string =>
  metric.agg === 'sum' ? fmtInt(value) : fmtOne(value);

export const csvHref = (w: MetricWindow): string => {
  const rows = [
    'date,current,period_before',
    ...w.dates.map(
      (d, i) =>
        `${d.toISOString().slice(0, 10)},${(w.current[i] ?? 0).toFixed(1)},${(w.before[i] ?? 0).toFixed(1)}`,
    ),
  ];
  return `data:text/csv;charset=utf-8,${encodeURIComponent(rows.join('\n'))}`;
};

export const linePath = (
  series: ReadonlyArray<number>,
  lo: number,
  hi: number,
  width: number,
  height: number,
): {
  readonly stroke: string;
  readonly fill: string;
  readonly xOf: (i: number) => number;
  readonly yOf: (v: number) => number;
} => {
  const n = Math.max(1, series.length - 1);
  const span = Math.max(1e-6, hi - lo);
  const xOf = (i: number) => (i / n) * width;
  const yOf = (v: number) => height - ((v - lo) / span) * height;
  const pts = series.map(
    (v, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(2)},${yOf(v).toFixed(2)}`,
  );
  const stroke = pts.join(' ');
  const fill = `${stroke} L${width.toFixed(2)},${height.toFixed(2)} L0,${height.toFixed(2)} Z`;
  return { stroke, fill, xOf, yOf };
};
