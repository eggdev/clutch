import type { Hue } from '@repo/design-system/ui/block-colors';

export type Lead = {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly hue: Hue;
  readonly role: string;
  readonly why: string;
  /** Minutes since the lead came in. */
  readonly age: number;
  readonly tags: ReadonlyArray<string>;
  /** Clinic fit, buying intent, engagement, timing. */
  readonly parts: readonly [number, number, number, number];
};

export const LEADS: ReadonlyArray<Lead> = [
  {
    id: 'hannah',
    name: 'Hannah Weber',
    initials: 'HW',
    hue: 'sky',
    role: 'Practice manager, Lakeside Physio',
    why: 'Runs four treatment rooms and asked about waitlists twice.',
    age: 12,
    tags: ['4 rooms', 'Waitlist questions', 'Pricing page twice'],
    parts: [94, 88, 90, 92],
  },
  {
    id: 'tobias',
    name: 'Tobias Grant',
    initials: 'TG',
    hue: 'emerald',
    role: 'Owner, Brightwell Dental',
    why: 'Booked a demo and invited two colleagues to it.',
    age: 41,
    tags: ['Demo booked', '2 colleagues invited'],
    parts: [84, 90, 88, 82],
  },
  {
    id: 'samir',
    name: 'Samir Haddad',
    initials: 'SH',
    hue: 'orange',
    role: 'IT lead, Riverside Clinics',
    why: 'A group of six clinics asking about single sign-on.',
    age: 24 * 60,
    tags: ['6 clinics', 'Single sign-on'],
    parts: [86, 74, 84, 84],
  },
  {
    id: 'aiko',
    name: 'Aiko Tanaka',
    initials: 'AT',
    hue: 'violet',
    role: 'Head of operations, Cedar Family Practice',
    why: 'Good fit, but their current contract runs until spring.',
    age: 2 * 60,
    tags: ['Contract until spring', '3 rooms'],
    parts: [80, 70, 76, 66],
  },
  {
    id: 'leon',
    name: 'Leon Martel',
    initials: 'LM',
    hue: 'pink',
    role: 'Receptionist, Northfield Chiropractic',
    why: 'Read the pricing page three times this week.',
    age: 3 * 60,
    tags: ['Pricing page 3 times', 'Not the buyer'],
    parts: [62, 76, 60, 58],
  },
  {
    id: 'grace',
    name: 'Grace Obi',
    initials: 'GO',
    hue: 'amber',
    role: 'Founder, Kindred Therapy',
    why: 'A solo practice with a small number of bookings.',
    age: 5 * 60,
    tags: ['Solo practice', 'Few bookings'],
    parts: [40, 52, 50, 50],
  },
  {
    id: 'elena',
    name: 'Elena Rossi',
    initials: 'ER',
    hue: 'sky',
    role: 'Student, No clinic named',
    why: 'Signed up with a personal address and no clinic.',
    age: 25 * 60,
    tags: ['Personal address'],
    parts: [14, 20, 28, 22],
  },
];

export const LEAD_PARTS = [
  { label: 'Clinic fit', color: 'oklch(0.707 0.165 254.6)' },
  { label: 'Buying intent', color: 'oklch(0.792 0.209 151.7)' },
  { label: 'Engagement', color: 'oklch(0.78 0.14 293)' },
  { label: 'Timing', color: 'oklch(0.75 0.183 55.9)' },
] as const;

export const LEAD_STRONG = 80;
export const LEAD_RESCORE_MS = 330;
export const LEAD_SEND_MS = 900;

export function leadOverall(parts: ReadonlyArray<number>): number {
  return Math.round(parts.reduce((a, b) => a + b, 0) / Math.max(1, parts.length));
}

export function leadAgeLabel(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  if (minutes < 24 * 60) {
    return `${Math.round(minutes / 60)} h`;
  }
  return '1 day';
}

export function leadRingTone(score: number): 'good' | 'mid' | 'low' {
  if (score >= LEAD_STRONG) {
    return 'good';
  }
  if (score >= 60) {
    return 'mid';
  }
  return 'low';
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function rescoreParts(parts: ReadonlyArray<number>, seed: number): ReadonlyArray<number> {
  const next = seeded(seed);
  return parts.map((p) => Math.max(0, Math.min(100, p + Math.round((next() - 0.5) * 12))));
}

export function leadOrderFor(
  by: 'score' | 'newest',
  parts: ReadonlyArray<ReadonlyArray<number>>,
): ReadonlyArray<number> {
  return LEADS.map((_, i) => i).toSorted((a, b) =>
    by === 'score'
      ? leadOverall(parts[b] ?? []) - leadOverall(parts[a] ?? []) || a - b
      : (LEADS[a]?.age ?? 0) - (LEADS[b]?.age ?? 0) || a - b,
  );
}
