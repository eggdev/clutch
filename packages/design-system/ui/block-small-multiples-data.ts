import { rng } from '@repo/design-system/fixtures/random';

export const BLUE = 'oklch(0.707 0.165 254.6)';
const GREEN = 'oklch(0.78 0.12 150)';
const CORAL = 'oklch(0.76 0.14 38)';
const PURPLE = 'oklch(0.76 0.12 290)';
const PINK = 'oklch(0.78 0.13 350)';
export const GOOD_COLOR = 'oklch(0.8 0.13 152)';
export const BAD_COLOR = 'oklch(0.8 0.12 45)';

export const WEEKS = 26;
export const FLAT_BELOW = 4;
const START = new Date(2026, 4, 4);

type ClinicSpec = {
  readonly name: string;
  readonly color: string;
  readonly latest: number;
  readonly growth: number;
  readonly lo: number;
  readonly hi: number;
  readonly seed: number;
  readonly wobble: number;
};

const SPECS: ReadonlyArray<ClinicSpec> = [
  {
    name: 'Harbour Street',
    color: BLUE,
    latest: 536,
    growth: 29.8,
    lo: 398,
    hi: 556,
    seed: 3,
    wobble: 0.12,
  },
  {
    name: 'Orchard Road',
    color: PURPLE,
    latest: 321,
    growth: -9.1,
    lo: 308,
    hi: 368,
    seed: 8,
    wobble: 0.5,
  },
  {
    name: 'Mill Lane',
    color: GREEN,
    latest: 295,
    growth: -0.7,
    lo: 269,
    hi: 319,
    seed: 14,
    wobble: 0.55,
  },
  {
    name: 'Northgate',
    color: CORAL,
    latest: 270,
    growth: 42.9,
    lo: 179,
    hi: 280,
    seed: 21,
    wobble: 0.1,
  },
  {
    name: 'Castle Hill',
    color: CORAL,
    latest: 243,
    growth: -11.6,
    lo: 232,
    hi: 294,
    seed: 30,
    wobble: 0.22,
  },
  {
    name: 'Riverside',
    color: BLUE,
    latest: 234,
    growth: -1.3,
    lo: 221,
    hi: 253,
    seed: 37,
    wobble: 0.6,
  },
  {
    name: 'The Quay',
    color: PINK,
    latest: 211,
    growth: 48.6,
    lo: 134,
    hi: 220,
    seed: 41,
    wobble: 0.1,
  },
  {
    name: 'Elm Park',
    color: GREEN,
    latest: 160,
    growth: 61.6,
    lo: 92,
    hi: 167,
    seed: 52,
    wobble: 0.1,
  },
];

export type Clinic = {
  readonly series: ReadonlyArray<number>;
} & ClinicSpec;

function buildClinic(spec: ClinicSpec): Clinic {
  const rand = rng(spec.seed * 977);
  const first = Math.round(spec.latest / (1 + spec.growth / 100));
  const raw: Array<number> = [];
  for (let k = 1; k < WEEKS - 1; k++) {
    const t = k / (WEEKS - 1);
    const trend = spec.growth >= 0 ? t : 1 - t * 0.35;
    raw.push(trend + (rand() - 0.5) * 2 * spec.wobble);
  }
  const rmin = Math.min(...raw);
  const rmax = Math.max(...raw);
  const span = rmax - rmin || 1;
  const mid = raw.map((r) => Math.round(spec.lo + ((r - rmin) / span) * (spec.hi - spec.lo)));
  return { ...spec, series: [first, ...mid, spec.latest] };
}

const CLINICS: ReadonlyArray<Clinic> = SPECS.map(buildClinic);
export const TOTALS: ReadonlyArray<number> = Array.from({ length: WEEKS }, (_, k) =>
  CLINICS.reduce((a, c) => a + (c.series[k] ?? 0), 0),
);
const TOTAL_MIN = Math.min(...TOTALS);
const TOTAL_MAX = Math.max(...TOTALS);
const SHARED_LO = Math.round(Math.min(...CLINICS.map((c) => c.lo)) * 0.5);
const SHARED_HI = Math.round(Math.max(...CLINICS.map((c) => c.hi)) * 1.068);

const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
export const weekLabel = (k: number) =>
  monthDay.format(new Date(START.getFullYear(), START.getMonth(), START.getDate() + k * 7));

const MINUS = '−';
const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const fmtInt = (n: number) =>
  `${n < 0 ? MINUS : ''}${intFmt.format(Math.abs(Math.round(n)))}`;
export const fmtPct = (n: number, digits = 1) =>
  `${n < 0 ? MINUS : ''}${Math.abs(n).toFixed(digits)}%`;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export type SortId = 'latest' | 'growth' | 'name';

export const SORT_OPTIONS: ReadonlyArray<{ readonly value: SortId; readonly label: string }> = [
  { value: 'latest', label: 'Latest' },
  { value: 'growth', label: 'Growth' },
  { value: 'name', label: 'Name' },
];

export const SCALE_OPTIONS: ReadonlyArray<{ readonly value: string; readonly label: string }> = [
  { value: 'own', label: 'Own scale' },
  { value: 'shared', label: 'Shared scale' },
];

export function sortedClinics(by: SortId): ReadonlyArray<Clinic> {
  return CLINICS.toSorted((a, b) => {
    if (by === 'latest') {
      return b.latest - a.latest;
    }
    return by === 'growth' ? b.growth - a.growth : a.name.localeCompare(b.name);
  });
}

export function cellGeometry(c: Clinic, shared: boolean, width: number, height: number) {
  const lo = shared ? SHARED_LO : c.lo;
  const hi = shared ? SHARED_HI : c.hi;
  const y = (v: number) => height - ((v - lo) / (hi - lo || 1)) * height;
  const x = (k: number) => (k / (WEEKS - 1)) * width;
  const lineD = c.series
    .map((v, k) => `${k === 0 ? 'M' : 'L'} ${x(k).toFixed(3)} ${y(v).toFixed(3)}`)
    .join(' ');
  const areaD = `${lineD} L ${width} ${height} L 0 ${height} Z`;
  const totalSpan = TOTAL_MAX - TOTAL_MIN || 1;
  const totalD = TOTALS.map(
    (t, k) =>
      `${k === 0 ? 'M' : 'L'} ${x(k).toFixed(3)} ${(height - ((t - TOTAL_MIN) / totalSpan) * height).toFixed(3)}`,
  ).join(' ');
  return { lo, hi, x, y, lineD, areaD, totalD };
}
