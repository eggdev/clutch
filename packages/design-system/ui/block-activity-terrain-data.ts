import { rng } from '@repo/design-system/fixtures/random';

/**
 * A week of hourly counts for three figures. Each day's total and busiest hour
 * are fixed (they are the numbers the block states); the hours in between come
 * from a daily shape and a seeded wobble, rounded so the day adds up exactly.
 */

export const figureIds = ['bookings', 'checkins', 'messages'] as const;
export type FigureId = (typeof figureIds)[number];

export const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** The clinics are open Monday to Friday 06:00 to 20:59, Saturday to 19:59 and Sunday 07:00 to 19:59. */
const OPEN: ReadonlyArray<readonly [number, number]> = [
  [6, 20],
  [6, 20],
  [6, 20],
  [6, 20],
  [6, 20],
  [6, 19],
  [7, 19],
];

const at = (list: ReadonlyArray<number>, index: number) => list[index] ?? 0;

/** The first and last open hour of a day. */
export const openHours = (day: number): readonly [number, number] => OPEN[day] ?? [0, -1];

export const isOpen = (day: number, hour: number) => {
  const [from, to] = openHours(day);
  return hour >= from && hour <= to;
};

type Busiest = {
  readonly hour: number;
  readonly value: number;
};

export type Figure = {
  readonly id: FigureId;
  readonly label: string;
  /** `bookings`, `check-ins`: plural, as the block says it. */
  readonly noun: string;
  /** Counts by day (Monday first) and hour (0 to 23); closed hours are 0. */
  readonly grid: ReadonlyArray<ReadonlyArray<number>>;
  readonly dayTotals: ReadonlyArray<number>;
  readonly busiest: ReadonlyArray<Busiest>;
  readonly total: number;
  /** Change on the week before, in percent. */
  readonly delta: number;
  /** The hour of the day with the most activity across the week. */
  readonly peakHour: number;
  readonly busiestDay: number;
  readonly max: number;
};

type Spec = {
  readonly label: string;
  readonly noun: string;
  readonly seed: number;
  readonly dayTotals: ReadonlyArray<number>;
  readonly busiest: ReadonlyArray<Busiest>;
  readonly delta: number;
  /** Relative weight of each hour 06 to 20. */
  readonly shape: ReadonlyArray<number>;
};

const SPECS: Readonly<Record<FigureId, Spec>> = {
  bookings: {
    label: 'Bookings',
    noun: 'bookings',
    seed: 11,
    dayTotals: [592, 508, 469, 493, 461, 228, 45],
    busiest: [
      { hour: 9, value: 78 },
      { hour: 9, value: 62 },
      { hour: 9, value: 53 },
      { hour: 15, value: 58 },
      { hour: 9, value: 56 },
      { hour: 10, value: 47 },
      { hour: 10, value: 5 },
    ],
    delta: 7.5,
    shape: [0.12, 0.38, 0.72, 1, 0.82, 0.7, 0.5, 0.52, 0.62, 0.66, 0.56, 0.44, 0.3, 0.18, 0.1],
  },
  checkins: {
    label: 'Check-ins',
    noun: 'check-ins',
    seed: 23,
    dayTotals: [418, 393, 366, 378, 309, 177, 36],
    busiest: [
      { hour: 9, value: 52 },
      { hour: 9, value: 52 },
      { hour: 10, value: 44 },
      { hour: 10, value: 45 },
      { hour: 11, value: 34 },
      { hour: 9, value: 36 },
      { hour: 9, value: 5 },
    ],
    delta: 3.1,
    shape: [0.1, 0.32, 0.7, 1, 0.94, 0.84, 0.6, 0.54, 0.5, 0.44, 0.38, 0.28, 0.16, 0.08, 0.04],
  },
  messages: {
    label: 'Messages',
    noun: 'messages',
    seed: 37,
    dayTotals: [409, 359, 343, 359, 308, 142, 31],
    busiest: [
      { hour: 20, value: 38 },
      { hour: 20, value: 33 },
      { hour: 19, value: 35 },
      { hour: 9, value: 32 },
      { hour: 19, value: 27 },
      { hour: 19, value: 12 },
      { hour: 9, value: 3 },
    ],
    delta: -5.7,
    shape: [0.1, 0.2, 0.34, 0.55, 0.5, 0.45, 0.44, 0.42, 0.45, 0.5, 0.56, 0.62, 0.72, 0.78, 1.2],
  },
};

/** One day: `total` counts over the open hours with `peak` at `peakHour` and no hour above it. */
function buildDay(spec: Spec, day: number, next: () => number): Array<number> {
  const [from, to] = openHours(day);
  const { hour: peakHour, value: peak } = spec.busiest[day] ?? { hour: from, value: 0 };
  const rest = at(spec.dayTotals, day) - peak;
  const slots: Array<number> = [];
  for (let hour = from; hour <= to; hour++) {
    if (hour !== peakHour) {
      slots.push(hour);
    }
  }
  const weights = slots.map((hour) => at(spec.shape, hour - 6) * (0.78 + 0.44 * next()));
  // The other hours stay under the peak: scale the weights so the day adds up,
  // flattening whatever would reach the cap.
  const cap = Math.min(
    peak,
    Math.max(Math.ceil(rest / slots.length), Math.min(peak - 1, Math.round(peak * 0.93)), 1),
  );
  const fill = (scale: number) => weights.reduce((sum, w) => sum + Math.min(cap, scale * w), 0);
  let lo = 0;
  let hi = 1e6;
  for (let step = 0; step < 80; step++) {
    const mid = (lo + hi) / 2;
    if (fill(mid) < rest) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const raw = weights.map((w) => Math.min(cap, hi * w));
  const counts = raw.map(Math.floor);
  let left = rest - counts.reduce((sum, n) => sum + n, 0);
  const order = raw
    .map((r, index) => [r - Math.floor(r), index] as const)
    .toSorted((a, b) => b[0] - a[0]);
  for (let guard = 0; left > 0 && guard < 1000; guard++) {
    const slot = order[guard % order.length]?.[1] ?? 0;
    if (at(counts, slot) < cap) {
      counts[slot] = at(counts, slot) + 1;
      left--;
    }
  }
  const out = Array.from({ length: 24 }, () => 0);
  for (const [k, hour] of slots.entries()) {
    out[hour] = at(counts, k);
  }
  out[peakHour] = peak;
  return out;
}

function build(id: FigureId): Figure {
  const spec = SPECS[id];
  const next = rng(spec.seed);
  const grid = DAYS.map((_, day) => buildDay(spec, day, next));
  const byHour = Array.from({ length: 24 }, (_, hour) =>
    grid.reduce((sum, row) => sum + at(row, hour), 0),
  );
  return {
    id,
    label: spec.label,
    noun: spec.noun,
    grid,
    dayTotals: spec.dayTotals,
    busiest: spec.busiest,
    total: spec.dayTotals.reduce((sum, n) => sum + n, 0),
    delta: spec.delta,
    peakHour: byHour.indexOf(Math.max(...byHour)),
    busiestDay: spec.dayTotals.indexOf(Math.max(...spec.dayTotals)),
    max: Math.max(...grid.flat()),
  };
}

export const figures: Readonly<Record<FigureId, Figure>> = {
  bookings: build('bookings'),
  checkins: build('checkins'),
  messages: build('messages'),
};

export const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
