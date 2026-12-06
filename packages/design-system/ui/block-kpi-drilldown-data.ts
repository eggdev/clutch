export const KPI_BLUE = 'oklch(0.707 0.165 254.6)';

export const KPI_RANGES = [
  { value: '7', label: '7 days', days: 7 },
  { value: '30', label: '30 days', days: 30 },
  { value: '90', label: '90 days', days: 90 },
] as const;

export type KpiMetric = {
  readonly id: string;
  readonly label: string;
  readonly good: 'up' | 'down';
  readonly days: ReadonlyArray<number>;
};

const KPI_TODAY = new Date(2026, 9, 31);
const KPI_HISTORY = 180;
const CLINIC_WEEK = [0.92, 1.01, 1.05, 1.07, 1.03, 0.98, 0.93] as const;

export const kpiAddDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function dailySeries(
  seed: number,
  base: number,
  trend: number,
  noise = 0.09,
): ReadonlyArray<number> {
  const rand = rng(seed);
  const out: Array<number> = [];
  for (let i = 0; i < KPI_HISTORY; i++) {
    const day = kpiAddDays(KPI_TODAY, i - (KPI_HISTORY - 1));
    const growth = 1 + trend * (i / Math.max(1, KPI_HISTORY - 1));
    const wobble = 1 + (rand() + rand() - 1) * noise;
    out.push(base * growth * (CLINIC_WEEK[day.getDay()] ?? 1) * wobble);
  }
  return out;
}

function fitWindows(
  series: ReadonlyArray<number>,
  window: number,
  current: number,
  before: number,
): ReadonlyArray<number> {
  const n = series.length;
  const partSum = (from: number, to: number) => series.slice(from, to).reduce((a, b) => a + b, 0);
  const a = current / partSum(n - window, n);
  const b = before / partSum(n - 2 * window, n - window);
  return series.map((v, i) => (i >= n - window ? v * a : v * b));
}

export const KPIS: ReadonlyArray<KpiMetric> = [
  {
    id: 'bookings',
    label: 'Bookings',
    good: 'up',
    days: fitWindows(dailySeries(5, 180, 0.2), 30, 5455, 5455 / 1.058),
  },
  {
    id: 'patients',
    label: 'New patients',
    good: 'up',
    days: fitWindows(dailySeries(8, 32, 0.26), 30, 966, 966 / 1.076),
  },
  {
    id: 'cancellations',
    label: 'Cancellations',
    good: 'down',
    days: fitWindows(dailySeries(13, 20, 0.12), 30, 613, 613 / 1.03),
  },
  {
    id: 'noshows',
    label: 'No-shows',
    good: 'down',
    days: fitWindows(dailySeries(21, 9.4, -0.06), 30, 279, 279 / 0.921),
  },
];

const KPI_CLINICS = [
  { name: 'Harbour Street', share: 0.31 },
  { name: 'Mill Lane', share: 0.24 },
  { name: 'Northgate', share: 0.2 },
  { name: 'Orchard Road', share: 0.15 },
  { name: 'The Quay', share: 0.1 },
] as const;

const sum = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0);

export const kpiPctChange = (current: number, before: number) =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;

export function kpiWindowOf(k: KpiMetric, days: number) {
  const n = k.days.length;
  const current = k.days.slice(n - days);
  const before = k.days.slice(n - 2 * days, n - days);
  const total = Math.round(sum(current));
  const totalBefore = Math.round(sum(before));
  return {
    dates: current.map((_, i) => kpiAddDays(KPI_TODAY, i - (days - 1))),
    current,
    before,
    total,
    totalBefore,
    pct: kpiPctChange(total, totalBefore),
  };
}

export function kpiSplitByClinic(k: KpiMetric, total: number, totalBefore: number) {
  const next = rng(k.id.length * 131 + 7);
  const drift = KPI_CLINICS.map(() => 0.9 + next() * 0.22);
  const beforeShares = KPI_CLINICS.map((c, i) => c.share / (drift[i] ?? 1));
  const norm = sum(beforeShares);
  const now = KPI_CLINICS.map((c) => Math.round(c.share * total));
  now[now.length - 1] = total - sum(now.slice(0, -1));
  const was = beforeShares.map((s) => Math.round((s / norm) * totalBefore));
  was[was.length - 1] = totalBefore - sum(was.slice(0, -1));
  return KPI_CLINICS.map((c, i) => ({
    name: c.name,
    share: c.share,
    now: now[i] ?? 0,
    was: was[i] ?? 0,
  }));
}

export function kpiLinePath(values: ReadonlyArray<number>, lo: number, hi: number): string {
  const span = Math.max(hi - lo, 1);
  const last = Math.max(1, values.length - 1);
  return values
    .map((v, i) => {
      const x = ((i / last) * 100).toFixed(2);
      const y = (100 - ((v - lo) / span) * 100).toFixed(2);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

export const kpiEndDate = KPI_TODAY;
const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const weekdayMonthDayFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
});

export const kpiFmtInt = (n: number) =>
  `${n < 0 ? '−' : ''}${intFmt.format(Math.abs(Math.round(n)))}`;
export const kpiFmtPct = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}%`;
export const kpiFmtMonthDay = (d: Date) => monthDayFmt.format(d);
export const kpiFmtWeekdayMonthDay = (d: Date) => weekdayMonthDayFmt.format(d);
