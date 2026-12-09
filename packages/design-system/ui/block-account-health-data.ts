import { rng } from '@repo/design-system/fixtures/random';
import type { Status } from '@repo/design-system/ui/block-colors';
import type { IconShape } from '@repo/design-system/ui/options';
import { line } from 'd3-shape';
import { Bell, Calendar, Globe, MessageSquare, Users } from 'lucide';

export type Period = '30' | '90';

export type Signal = {
  readonly id: string;
  readonly label: string;
  readonly icon: ReadonlyArray<IconShape>;
  /** The current reading, the same over either period. */
  readonly value: string;
  readonly status: Status;
  /** Change over the period, in percent. */
  readonly delta: Readonly<Record<Period, number>>;
  readonly seed: number;
};

export const SIGNALS: ReadonlyArray<Signal> = [
  {
    id: 'bookings',
    label: 'Bookings made',
    icon: Calendar,
    value: '395 a week',
    status: 'risk',
    delta: { '30': -12.6, '90': -26.2 },
    seed: 3,
  },
  {
    id: 'staff',
    label: 'Staff signing in',
    icon: Users,
    value: '14 a day',
    status: 'watch',
    delta: { '30': -10.1, '90': -26.3 },
    seed: 7,
  },
  {
    id: 'support',
    label: 'Support requests',
    icon: MessageSquare,
    value: '6 open',
    status: 'watch',
    delta: { '30': 27.3, '90': 200 },
    seed: 11,
  },
  {
    id: 'reminders',
    label: 'Reminders sent',
    icon: Bell,
    value: '98.5%',
    status: 'good',
    delta: { '30': 0.1, '90': 0.4 },
    seed: 17,
  },
  {
    id: 'online',
    label: 'Booked online',
    icon: Globe,
    value: '62.5%',
    status: 'good',
    delta: { '30': 3.6, '90': 15.1 },
    seed: 23,
  },
];

export const SUMMARIES: ReadonlyArray<string> = [
  'Bookings fell 26.2% in 90 days and fewer staff sign in. Patients still book online.',
  'Staff sign-ins are down 26.3% and 6 support requests are open. Reminders still arrive.',
  'Bookings keep falling while support requests climb. Online booking is holding steady.',
];

export const ACCOUNT = {
  name: 'Calder and Wren Physiotherapy',
  plan: 'Group plan, 5 clinics',
  score: 58,
  renews: { label: 'Dec 12', daysLeft: 42, termDays: 365 },
  nextStep: 'Call Tomas Lindqvist by Nov 14 about staff sign-ins',
} as const;

export const PERIODS: ReadonlyArray<{ readonly value: Period; readonly label: string }> = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

export const SPARK = { width: 80, height: 24 } as const;

/** The band a score falls in. */
export const band = (score: number): Status => {
  if (score >= 75) {
    return 'good';
  }
  return score >= 50 ? 'watch' : 'risk';
};

/** A noisy trend line that ends in the direction of `delta`; a large rise is capped to keep it on the page. */
const trendLine = (seed: number, points: number, delta: number): ReadonlyArray<number> => {
  const next = rng(seed);
  const end = delta >= 0 ? 1 + Math.min(delta, 60) / 100 : 1 / (1 + Math.abs(delta) / 100);
  return Array.from({ length: points }, (_, i) => {
    const t = i / (points - 1);
    return 1 + (end - 1) * t + (next() - 0.5) * 0.09;
  });
};

/** The path of a signal's trend line over a period, in the box of `SPARK`. */
export function sparkPath(signal: Signal, period: Period): string {
  const values = trendLine(signal.seed, period === '90' ? 90 : 30, signal.delta[period]);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const draw = line<number>()
    .x((_, i) => (i / (values.length - 1)) * SPARK.width)
    .y((v) => 2 + (1 - (v - lo) / span) * (SPARK.height - 4));
  return draw(values) ?? '';
}

/** The change in the score over a period, in points. */
export const scoreDrop = (period: Period) => (period === '90' ? 9 : 4);

/** How much of the plan term has passed, in percent. */
export const elapsedPercent = () =>
  ((ACCOUNT.renews.termDays - ACCOUNT.renews.daysLeft) / ACCOUNT.renews.termDays) * 100;

/** `12.6%`: a change without its sign. */
export const deltaText = (delta: number) => `${Math.abs(delta).toFixed(1)}%`;
