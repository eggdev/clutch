import type { Status } from '@repo/design-system/ui/block-colors';
import { rng } from '@repo/design-system/ui/block-random';
import { area, curveLinear, line } from 'd3-shape';

export const UPTIME_DAYS = 90;
export const UPTIME_POINTS = 48;
export const UPTIME_FIRST_DAY = new Date(2026, 7, 3);
export const REMINDERS_INDEX = 2;
export const SIM_UPTIME = 99.89;

export const UPTIME_BLUE = 'oklch(0.72 0.12 250)';
export const STATUS_INK: Readonly<Record<Status, string>> = {
  good: 'oklch(0.87 0.17 152)',
  watch: 'oklch(0.85 0.15 88)',
  risk: 'oklch(0.8 0.12 45)',
};
export const BAR_INK: Readonly<Record<Status, string>> = {
  good: 'oklch(0.84 0.13 145)',
  watch: 'oklch(0.85 0.15 88)',
  risk: 'oklch(0.8 0.12 45)',
};

export type UptimeService = {
  readonly name: string;
  readonly uptime: number;
  readonly mean: number;
  readonly low: number;
  readonly high: number;
};

export type UptimeIncident = {
  readonly id: string;
  readonly service: number;
  readonly day: number;
  readonly status: Exclude<Status, 'good'>;
  readonly title: string;
  readonly minutes: number;
  readonly started: string;
  readonly effect: string;
};

export const UPTIME_SERVICES: ReadonlyArray<UptimeService> = [
  { name: 'Booking page', uptime: 99.96, mean: 189, low: 158, high: 212 },
  { name: 'Clinic calendar', uptime: 99.95, mean: 142, low: 118, high: 171 },
  { name: 'Reminders', uptime: 99.96, mean: 233, low: 201, high: 268 },
  { name: 'Patient records', uptime: 99.98, mean: 121, low: 98, high: 149 },
  { name: 'Sign-in', uptime: 99.97, mean: 96, low: 74, high: 122 },
];

export const UPTIME_INCIDENTS: ReadonlyArray<UptimeIncident> = [
  {
    id: 'reminders-oct-24',
    service: 2,
    day: 82,
    status: 'risk',
    title: 'Reminder texts sent late',
    minutes: 47,
    started: '07:40',
    effect: 'Appointment reminders left the queue up to 47 minutes late. No texts were lost.',
  },
  {
    id: 'booking-oct-12',
    service: 0,
    day: 70,
    status: 'watch',
    title: 'Booking page slow to load',
    minutes: 12,
    started: '12:05',
    effect: 'The page took several seconds to open. Bookings still went through.',
  },
  {
    id: 'calendar-oct-5',
    service: 1,
    day: 63,
    status: 'risk',
    title: 'Calendar changes did not save',
    minutes: 64,
    started: '09:18',
    effect:
      'Changes made in the calendar were not kept. Clinics were asked to re-enter them once the fix was live.',
  },
  {
    id: 'signin-sep-28',
    service: 4,
    day: 56,
    status: 'watch',
    title: 'Sign-in codes arrived late',
    minutes: 8,
    started: '08:52',
    effect: 'One-time sign-in codes took up to a minute to arrive.',
  },
  {
    id: 'records-sep-20',
    service: 3,
    day: 48,
    status: 'watch',
    title: 'Patient records slow to open',
    minutes: 9,
    started: '15:31',
    effect: 'Records opened slowly. Nothing was changed or lost.',
  },
  {
    id: 'booking-sep-3',
    service: 0,
    day: 31,
    status: 'risk',
    title: 'Booking page would not open',
    minutes: 31,
    started: '06:12',
    effect: 'The booking page showed an error. Phone and front-desk bookings were not affected.',
  },
  {
    id: 'signin-aug-9',
    service: 4,
    day: 6,
    status: 'watch',
    title: 'Sign-in asked twice',
    minutes: 5,
    started: '10:44',
    effect: 'Some people were asked to sign in a second time.',
  },
];

export const SIMULATED_INCIDENT: UptimeIncident = {
  id: 'simulated',
  service: REMINDERS_INDEX,
  day: -1,
  status: 'risk',
  title: 'Simulated outage',
  minutes: 38,
  started: '13:20',
  effect: 'This is a simulation. No clinic is affected.',
};

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const uptimeDayDate = (day: number) => addDays(UPTIME_FIRST_DAY, day);

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const weekdayMonthDayFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
});

export const fmtCount = (n: number) => intFmt.format(Math.round(n));
export const fmtMonthDay = (d: Date) => monthDayFmt.format(d);
export const fmtWeekdayMonthDay = (d: Date) => weekdayMonthDayFmt.format(d);

export const incidentDateText = (inc: UptimeIncident) =>
  inc.day < 0 ? 'Today' : fmtMonthDay(uptimeDayDate(inc.day));

export function clockAdd(start: string, addMinutes: number): string {
  const parts = start.split(':');
  const hh = Number(parts[0] ?? 0);
  const mm = Number(parts[1] ?? 0);
  const total = hh * 60 + mm + addMinutes;
  const h = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function incidentOn(
  service: number,
  day: number,
  simulating: boolean,
): UptimeIncident | undefined {
  if (simulating && service === REMINDERS_INDEX && day === UPTIME_DAYS - 1) {
    return SIMULATED_INCIDENT;
  }
  return UPTIME_INCIDENTS.find((i) => i.service === service && i.day === day);
}

export const statusOn = (service: number, day: number, simulating: boolean): Status =>
  incidentOn(service, day, simulating)?.status ?? 'good';

export function serviceByIndex(index: number): UptimeService {
  return (
    UPTIME_SERVICES[clamp(index, 0, UPTIME_SERVICES.length - 1)] ?? {
      name: 'Booking page',
      uptime: 99.96,
      mean: 189,
      low: 158,
      high: 212,
    }
  );
}

function fitted(
  shape: ReadonlyArray<number>,
  low: number,
  high: number,
  targetMean: number,
): ReadonlyArray<number> {
  const lo = Math.min(...shape);
  const hi = Math.max(...shape);
  const span = hi - lo || 1;
  const unit = shape.map((s) => (s - lo) / span);
  const target = (targetMean - low) / (high - low);
  const avg = (p: number) => unit.reduce((acc, u) => acc + u ** p, 0) / unit.length;
  let a = 0.1;
  let b = 12;
  for (let k = 0; k < 40; k++) {
    const mid = (a + b) / 2;
    if (avg(mid) > target) {
      a = mid;
    } else {
      b = mid;
    }
  }
  const p = (a + b) / 2;
  return unit.map((u) => Math.round(low + (high - low) * u ** p));
}

function buildNormal(serviceIndex: number): ReadonlyArray<number> {
  const s = serviceByIndex(serviceIndex);
  const rand = rng(serviceIndex * 7919 + 13);
  const p1 = rand() * 6;
  const p2 = rand() * 6;
  const p3 = rand() * 6;
  const shape = Array.from(
    { length: UPTIME_POINTS },
    (_, i) =>
      0.55 * Math.sin(i * 0.31 + p1) +
      0.4 * Math.sin(i * 0.83 + p2) +
      0.25 * Math.sin(i * 1.7 + p3) +
      (rand() - 0.5) * 0.3,
  );
  return fitted(shape, s.low, s.high, s.mean);
}

function buildSpiking(): ReadonlyArray<number> {
  const rand = rng(4242);
  const shape = Array.from(
    { length: UPTIME_POINTS },
    (_, i) =>
      0.06 +
      rand() * 0.07 +
      Math.exp(-(((i - 41) / 3.2) ** 2)) +
      0.5 * Math.exp(-(((i - 33) / 2.6) ** 2)) +
      0.22 * Math.exp(-(((i - 45) / 1.6) ** 2)),
  );
  return fitted(shape, 136, 1037, 294);
}

export const NORMAL_SERIES: ReadonlyArray<ReadonlyArray<number>> = UPTIME_SERVICES.map((_, i) =>
  buildNormal(i),
);
export const SPIKE_SERIES: ReadonlyArray<number> = buildSpiking();

export const seriesMean = (values: ReadonlyArray<number>) =>
  values.length === 0 ? 0 : Math.round(values.reduce((a, b) => a + b, 0) / values.length);

export function pointTime(index: number) {
  const d = new Date(2026, 9, 30, 14, 30 + index * 30);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { clock: `${hh}:${mm}`, long: `${fmtMonthDay(d)}, ${hh}:${mm}` };
}

/** Builds SVG line and area paths for a response series in `[0..width] x [0..height]`. */
export function responsePaths(
  series: ReadonlyArray<number>,
  domainLow: number,
  domainHigh: number,
  width: number,
  height: number,
) {
  const span = domainHigh - domainLow || 1;
  const xOf = (i: number) => (i / (UPTIME_POINTS - 1)) * width;
  const yOf = (v: number) => ((domainHigh - v) / span) * height;
  const data = [...series];
  const stroke =
    line<number>()
      .x((_, i) => xOf(i))
      .y((v) => yOf(v))
      .curve(curveLinear)(data) ?? '';
  const fill =
    area<number>()
      .x((_, i) => xOf(i))
      .y0(height)
      .y1((v) => yOf(v))
      .curve(curveLinear)(data) ?? '';
  return { stroke, fill, xOf, yOf };
}
