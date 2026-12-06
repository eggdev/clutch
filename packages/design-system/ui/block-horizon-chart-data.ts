export const HORIZON_DAYS = 84;
export const HORIZON_START = new Date(2026, 7, 9);
export const ROW_H = 28;
const ROW_GAP = 4;
export const ROW_PITCH = ROW_H + ROW_GAP;
/** The gap in percent that fills every band. */
const FULL_GAP = 60;
const MINUS = '\u2212';

type HorizonSpec = {
  readonly name: string;
  readonly last: number;
  readonly gap: number;
};

const SPECS: ReadonlyArray<HorizonSpec> = [
  { name: 'Blood test', last: 21, gap: 5 },
  { name: 'Check-up', last: 17, gap: -26 },
  { name: 'Counselling', last: 14, gap: -9 },
  { name: 'Dental hygiene', last: 25, gap: 2 },
  { name: 'Eye test', last: 27, gap: 22 },
  { name: 'Follow-up', last: 52, gap: 4 },
  { name: 'Hearing test', last: 16, gap: -16 },
  { name: 'Nutrition', last: 13, gap: -23 },
  { name: 'Physiotherapy', last: 19, gap: -50 },
  { name: 'Podiatry', last: 14, gap: 16 },
  { name: 'Skin check', last: 8, gap: -43 },
  { name: 'Vaccination', last: 11, gap: -48 },
];

export type HorizonSeries = {
  readonly name: string;
  readonly values: ReadonlyArray<number>;
  readonly average: number;
  readonly gap: ReadonlyArray<number>;
};

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1_664_525 + 1_013_904_223) >>> 0;
    return s / 0x1_00_00_00_00;
  };
};

const build = (spec: HorizonSpec, seed: number): HorizonSeries => {
  const rand = rng(seed * 7919);
  const p1 = 18 + rand() * 12;
  const p2 = 7 + rand() * 5;
  const a1 = 0.2 + rand() * 0.12;
  const a2 = 0.07 + rand() * 0.06;
  const f1 = rand() * Math.PI * 2;
  const f2 = rand() * Math.PI * 2;
  const base = spec.last / (1 + spec.gap / 100);
  const values: Array<number> = [];
  for (let i = 0; i < HORIZON_DAYS - 1; i++) {
    const dev =
      a1 * Math.sin((i / p1) * Math.PI * 2 + f1) +
      a2 * Math.sin((i / p2) * Math.PI * 2 + f2) +
      (rand() - 0.5) * 0.2;
    values.push(Math.max(1, Math.round(base * (1 + dev))));
  }
  const target = Math.round(spec.last * (HORIZON_DAYS / (1 + spec.gap / 100) - 1));
  let sum = 0;
  for (const v of values) {
    sum += v;
  }
  let diff = target - sum;
  let at = 3;
  while (diff !== 0) {
    const step = diff > 0 ? 1 : -1;
    const cur = values[at] ?? 1;
    if (cur + step >= 1) {
      values[at] = cur + step;
      diff -= step;
    }
    at = (at + 7) % (HORIZON_DAYS - 1);
  }
  values.push(spec.last);
  let total = 0;
  for (const v of values) {
    total += v;
  }
  const average = total / HORIZON_DAYS;
  return { name: spec.name, values, average, gap: values.map((v) => v / average - 1) };
};

export const HORIZON_SERIES: ReadonlyArray<HorizonSeries> = SPECS.map((s, i) => build(s, i + 1));

export type HorizonSortId = 'name' | 'peak' | 'latest';

export const sortedHorizonSeries = (by: HorizonSortId): ReadonlyArray<HorizonSeries> => {
  const list = [...HORIZON_SERIES];
  if (by === 'name') {
    return list.toSorted((a, b) => a.name.localeCompare(b.name));
  }
  if (by === 'peak') {
    return list.toSorted((a, b) => Math.max(...b.gap) - Math.max(...a.gap));
  }
  return list.toSorted((a, b) => (b.gap[HORIZON_DAYS - 1] ?? 0) - (a.gap[HORIZON_DAYS - 1] ?? 0));
};

const ABOVE_PALETTE = ['#2b3e57', '#3f638e', '#5889c4', '#72a8e8'] as const;
const BELOW_PALETTE = ['#583529', '#834b35', '#b06443', '#da7f56'] as const;

export const bandColor = (side: 'above' | 'below', i: number, count: number): string => {
  const palette = side === 'above' ? ABOVE_PALETTE : BELOW_PALETTE;
  if (count <= 1) {
    return palette[0];
  }
  const idx = Math.round((i / (count - 1)) * (palette.length - 1));
  return palette[clamp(idx, 0, palette.length - 1)] ?? palette[0];
};

export const bandLabel = (i: number, count: number): string => {
  const width = FULL_GAP / count;
  const lo = Math.round(i * width);
  return i === count - 1 ? `${lo}%+` : `${lo}\u2013${Math.round((i + 1) * width)}%`;
};

/** SVG area path for one horizon band. */
export const bandPath = (
  gaps: ReadonlyArray<number>,
  sign: 1 | -1,
  i: number,
  count: number,
): string => {
  const width = FULL_GAP / count / 100;
  const pts = gaps.map((g, x) => {
    const fill = clamp((Math.max(0, g * sign) - i * width) / width, 0, 1);
    const y = Number((ROW_H - fill * ROW_H).toFixed(2));
    return `${x === 0 ? 'M' : 'L'}${x},${y}`;
  });
  return `${pts.join('')}L${gaps.length - 1},${ROW_H}L0,${ROW_H}Z`;
};

export const addDays = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const fmtMonthDay = (d: Date): string => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
export const fmtWeekdayMonthDay = (d: Date): string =>
  `${DAYS_SHORT[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`;
export const fmtNumber = (n: number): string => n.toLocaleString('en-US');

export const signedPct = (gap: number): string => {
  const pct = Math.round(gap * 100);
  return `${pct < 0 ? MINUS : '+'}${Math.abs(pct)}%`;
};

export const spokenGap = (gap: number): string => {
  const pct = Math.round(Math.abs(gap) * 100);
  return pct === 0 ? 'at its average' : `${pct}% ${gap > 0 ? 'above' : 'below'} its average`;
};

export const SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'peak', label: 'Peak' },
  { value: 'latest', label: 'Latest' },
] as const;

export const BAND_OPTIONS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
  { value: '4', label: '4' },
] as const;
