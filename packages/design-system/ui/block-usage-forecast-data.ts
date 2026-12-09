import { rng } from '@repo/design-system/fixtures/random';

export const FORECAST_DAYS = 31;
export const FORECAST_TODAY_DAY = 21;
const DAY_ONE = new Date(2026, 9, 10);

export const FORECAST_BLUE = 'oklch(0.707 0.165 254.6)';

export type UsageId = 'reminders' | 'video' | 'forms';

export type UsageDef = {
  readonly id: UsageId;
  readonly tab: string;
  readonly noun: string;
  readonly unit: string;
  readonly seed: number;
  readonly used: number;
  readonly projected: number;
  readonly low: number;
  readonly high: number;
  readonly budget: number;
  readonly step: number;
  readonly top: number;
  readonly tick: number;
  readonly rate: number;
};

export type ForecastRow = {
  readonly date: Date;
  readonly day: number;
  readonly y: number;
  readonly forecast: boolean;
  readonly low: number;
  readonly high: number;
};

export type Crossing = {
  readonly at: number;
  readonly day: number;
  readonly passed: boolean;
};

export const FORECAST_USAGES: ReadonlyArray<UsageDef> = [
  {
    id: 'reminders',
    tab: 'Reminders',
    noun: 'Text reminders',
    unit: 'messages',
    seed: 11,
    used: 6256,
    projected: 9495,
    low: 8782,
    high: 10_207,
    budget: 8000,
    step: 250,
    top: 15_000,
    tick: 5000,
    rate: 0.03,
  },
  {
    id: 'video',
    tab: 'Video',
    noun: 'Video visits',
    unit: 'minutes',
    seed: 17,
    used: 27_723,
    projected: 39_517,
    low: 36_923,
    high: 42_112,
    budget: 45_000,
    step: 1000,
    top: 60_000,
    tick: 20_000,
    rate: 0.04,
  },
  {
    id: 'forms',
    tab: 'Forms',
    noun: 'Intake forms',
    unit: 'forms',
    seed: 23,
    used: 2460,
    projected: 3869,
    low: 3559,
    high: 4178,
    budget: 2000,
    step: 50,
    top: 6000,
    tick: 2000,
    rate: 0.08,
  },
];

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const forecastDayDate = (day: number) => addDays(DAY_ONE, day);

const MINUS = '−';
const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const weekdayMonthDayFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
});

export const fmtInt = (n: number) =>
  `${n < 0 ? MINUS : ''}${intFmt.format(Math.abs(Math.round(n)))}`;
export const fmtPct = (n: number, digits = 1) =>
  `${n < 0 ? MINUS : ''}${Math.abs(n).toFixed(digits)}%`;
export const fmtUsd2 = (n: number) =>
  `${n < 0 ? MINUS : ''}$${Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
export function fmtK(n: number): string {
  if (n === 0) {
    return '0';
  }
  return n >= 1000 ? `${n / 1000}K` : String(n);
}
export const fmtMonthDay = (d: Date) => monthDayFmt.format(d);
export const fmtWeekdayMonthDay = (d: Date) => weekdayMonthDayFmt.format(d);

/** Cumulative usage to today, then a linear forecast with a widening confidence range. */
function buildRows(u: UsageDef): ReadonlyArray<ForecastRow> {
  const next = rng(u.seed);
  const weights = Array.from(
    { length: FORECAST_TODAY_DAY },
    (_, i) => (0.84 + 0.32 * (i / (FORECAST_TODAY_DAY - 1))) * (1 + (next() - 0.5) * 0.5),
  );
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  const rows: Array<ForecastRow> = weights.map((w, i) => {
    acc += (w / total) * u.used;
    const y = i === FORECAST_TODAY_DAY - 1 ? u.used : acc;
    return { date: forecastDayDate(i + 1), day: i + 1, y, forecast: false, low: y, high: y };
  });
  const slope = (u.projected - u.used) / (FORECAST_DAYS - FORECAST_TODAY_DAY);
  const half = (u.high - u.low) / 2;
  for (let day = FORECAST_TODAY_DAY + 1; day <= FORECAST_DAYS; day++) {
    const k = (day - FORECAST_TODAY_DAY) / (FORECAST_DAYS - FORECAST_TODAY_DAY);
    const mid = u.used + slope * (day - FORECAST_TODAY_DAY);
    rows.push({
      date: forecastDayDate(day),
      day,
      y: mid,
      forecast: true,
      low: mid - half * k,
      high: mid + half * k,
    });
  }
  return rows;
}

function defaultUsage(): UsageDef {
  return {
    id: 'reminders',
    tab: 'Reminders',
    noun: 'Text reminders',
    unit: 'messages',
    seed: 11,
    used: 6256,
    projected: 9495,
    low: 8782,
    high: 10_207,
    budget: 8000,
    step: 250,
    top: 15_000,
    tick: 5000,
    rate: 0.03,
  };
}

export const FORECAST_SERIES: Readonly<Record<UsageId, ReadonlyArray<ForecastRow>>> = {
  reminders: buildRows(FORECAST_USAGES[0] ?? defaultUsage()),
  video: buildRows(FORECAST_USAGES[1] ?? defaultUsage()),
  forms: buildRows(FORECAST_USAGES[2] ?? defaultUsage()),
};

export function usageById(id: string): UsageDef {
  return FORECAST_USAGES.find((u) => u.id === id) ?? defaultUsage();
}

/** Where usage meets the budget: in the past, on the forecast, or not this period. */
export function crossingOf(rows: ReadonlyArray<ForecastRow>, budget: number): Crossing | null {
  for (let i = 0; i < FORECAST_TODAY_DAY; i++) {
    const row = rows[i];
    if (row !== undefined && row.y >= budget) {
      const before = i === 0 ? 0 : (rows[i - 1]?.y ?? 0);
      const f = row.y === before ? 0 : (budget - before) / (row.y - before);
      return { at: i === 0 ? 1 : i + f, day: row.day, passed: true };
    }
  }
  const today = rows[FORECAST_TODAY_DAY - 1]?.y ?? 0;
  const end = rows[FORECAST_DAYS - 1]?.y ?? 0;
  if (end < budget || end === today) {
    return null;
  }
  const at =
    FORECAST_TODAY_DAY + ((budget - today) / (end - today)) * (FORECAST_DAYS - FORECAST_TODAY_DAY);
  return { at, day: Math.ceil(at - 1e-9), passed: false };
}

export const costOf = (u: UsageDef, amount: number, budget: number) =>
  Math.max(0, amount - budget) * u.rate;

export type ForecastGeometry = {
  readonly pastLine: string;
  readonly pastFill: string;
  readonly futureLine: string;
  readonly bandPath: string;
  readonly xToday: number;
  readonly yBudget: number;
  readonly base: number;
  readonly mark: { readonly x: number; readonly y: number } | null;
  readonly xAtIndex: (index: number) => number;
  readonly yAtValue: (value: number) => number;
};

/** Computes SVG paths and key coordinates for any plot box size. */
export function buildForecastGeometry(
  rows: ReadonlyArray<ForecastRow>,
  top: number,
  budget: number,
  crossing: Crossing | null,
  width: number,
  height: number,
): ForecastGeometry {
  const xAtIndex = (index: number) => (index / (FORECAST_DAYS - 1)) * width;
  const xAtDay = (day: number) => ((day - 1) / (FORECAST_DAYS - 1)) * width;
  const yAtValue = (v: number) => (1 - v / top) * height;
  const past = rows.slice(0, FORECAST_TODAY_DAY);
  const future = rows.slice(FORECAST_TODAY_DAY - 1);
  const pt = (r: ForecastRow, v: number) => `${xAtDay(r.day).toFixed(2)},${yAtValue(v).toFixed(2)}`;
  const pastPts = past.map((r) => pt(r, r.y));
  const futurePts = future.map((r) => pt(r, r.y));
  const highPts = future.map((r) => pt(r, r.high));
  const lowPts = future.toReversed().map((r) => pt(r, r.low));
  const xToday = xAtDay(FORECAST_TODAY_DAY);
  const base = yAtValue(0);
  const pastLine = pastPts.length > 0 ? `M ${pastPts.join(' L ')}` : '';
  const pastFill =
    pastPts.length > 0
      ? `${pastLine} L ${xToday.toFixed(2)},${base.toFixed(2)} L 0,${base.toFixed(2)} Z`
      : '';
  const futureLine = futurePts.length > 0 ? `M ${futurePts.join(' L ')}` : '';
  const bandPath =
    highPts.length > 0 && lowPts.length > 0
      ? `M ${highPts.join(' L ')} L ${lowPts.join(' L ')} Z`
      : '';
  const yBudget = yAtValue(budget);
  const mark = crossing === null ? null : { x: xAtDay(crossing.at), y: yBudget };
  return {
    pastLine,
    pastFill,
    futureLine,
    bandPath,
    xToday,
    yBudget,
    base,
    mark,
    xAtIndex,
    yAtValue,
  };
}
