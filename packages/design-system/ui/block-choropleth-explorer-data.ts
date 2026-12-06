export type MetricId = 'bookings' | 'noshows' | 'wait';

type Clinic = {
  readonly name: string;
  readonly bookings: number;
  readonly noShows: number;
  readonly wait: number;
};

export type Region = {
  readonly name: string;
  readonly bookings: number;
  readonly noShows: number;
  readonly wait: number;
  readonly col: number;
  readonly row: number;
  readonly clinics: ReadonlyArray<Clinic>;
};

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

const MINUS = '\u2212';
const intFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** A whole number with thousands separators, the way the source writes it. */
export const fmt = (n: number) =>
  `${n < 0 ? MINUS : ''}${intFormat.format(Math.abs(Math.round(n)))}`;
export const fmtDec = (n: number, digits = 1) =>
  `${n < 0 ? MINUS : ''}${Math.abs(n).toFixed(digits)}`;

function rng(seed: number) {
  let s = Math.trunc(seed) || 1;
  return () => {
    s = Math.trunc(s + 0x6d_2b_79_f5);
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const ROSTER: ReadonlyArray<readonly [string, number, number, number, number, number]> = [
  ['Kestrel Down', 1926, 8.1, 4.1, 2.5, 0],
  ['Brackenmoor', 1840, 5.9, 3.7, 2.5, 2],
  ['Greyholm', 1487, 8.4, 4.6, 3.5, 0],
  ['Calder Reach', 1467, 7.5, 3.8, 2, 1],
  ['Eastfold', 1464, 7.6, 4, 4, 1],
  ['Larchfield', 1435, 6.8, 3.4, 3.5, 2],
  ['Pennant Hill', 1323, 8.4, 4.4, 3, 1],
  ['Marrow Bay', 1122, 8.8, 4.9, 4.5, 2],
  ['Fenshore', 1096, 9.3, 5.2, 4, 3],
  ['Aldervale', 991, 7, 3.6, 1.5, 0],
  ['Nethercombe', 931, 5.3, 2.9, 1, 1],
  ['Dunmere', 858, 6.6, 3.3, 1.5, 2],
  ['Harrowmead', 834, 5.6, 3.1, 2, 3],
  ['Oakhaven', 527, 7.3, 3.9, 3, 3],
];

const FIRST = [
  'Copper',
  'Heron',
  'Foundry',
  'Linden',
  'Marsh',
  'Quarry',
  'Willow',
  'Harbor',
  'Cedar',
  'Ash',
  'Mill',
  'Bridge',
  'Ridge',
  'Stone',
  'Fern',
  'Cobble',
];
const SECOND = [
  'Row',
  'Court',
  'Yard',
  'Lane',
  'Gate',
  'Walk',
  'Green',
  'Place',
  'Square',
  'Cross',
];

function clinicsOf(
  seed: number,
  name: string,
  bookings: number,
  noShows: number,
  wait: number,
): ReadonlyArray<Clinic> {
  if (name === 'Brackenmoor') {
    return [
      { name: 'Copper Row', bookings: 579, noShows: 11.36, wait: 4.9 },
      { name: 'Heron Court', bookings: 596, noShows: 3.44, wait: 2.2 },
      { name: 'Foundry Yard', bookings: 665, noShows: 3.36, wait: 3.9 },
    ];
  }
  const rand = rng(seed * 104_729);
  const count = 2 + Math.floor(rand() * 3);
  const shares = Array.from({ length: count }, () => 0.6 + rand() * 0.8);
  const total = shares.reduce((a, b) => a + b, 0);
  const counts = shares.map((s) => Math.round((s / total) * bookings));
  counts[count - 1] = bookings - counts.slice(0, -1).reduce((a, b) => a + b, 0);
  const names = new Set<string>();
  while (names.size < count) {
    names.add(
      `${FIRST[Math.floor(rand() * FIRST.length)]} ${SECOND[Math.floor(rand() * SECOND.length)]}`,
    );
  }
  const nsNoise = counts.map(() => (rand() - 0.5) * 6);
  const waitNoise = counts.map(() => (rand() - 0.5) * 2.4);
  const shift = (noise: ReadonlyArray<number>) =>
    noise.reduce((a, n, i) => a + n * (counts[i] ?? 0), 0) / bookings;
  const nsShift = shift(nsNoise);
  const waitShift = shift(waitNoise);
  return [...names].map((n, i) => ({
    name: n,
    bookings: counts[i] ?? 0,
    noShows: Math.max(1, noShows + (nsNoise[i] ?? 0) - nsShift),
    wait: Math.max(0.8, wait + (waitNoise[i] ?? 0) - waitShift),
  }));
}

export const REGIONS: ReadonlyArray<Region> = ROSTER.map(
  ([name, bookings, noShows, wait, col, row], i) => ({
    name,
    bookings,
    noShows,
    wait,
    col,
    row,
    clinics: clinicsOf(i + 1, name, bookings, noShows, wait),
  }),
);

const totalBookings = REGIONS.reduce((a, r) => a + r.bookings, 0);
const weighted = (pick: (r: Region) => number) =>
  REGIONS.reduce((a, r) => a + pick(r) * r.bookings, 0) / totalBookings;

export type MetricSpec = {
  readonly id: MetricId;
  readonly label: string;
  readonly pick: (r: Region | Clinic) => number;
  readonly format: (n: number) => string;
  readonly subtitle: () => string;
  readonly list: string;
};

export const METRICS: Record<MetricId, MetricSpec> = {
  bookings: {
    id: 'bookings',
    label: 'Bookings',
    pick: (r) => r.bookings,
    format: (n) => fmt(n),
    subtitle: () => `${fmt(totalBookings)} bookings, last 30 days`,
    list: 'Bookings by region',
  },
  noshows: {
    id: 'noshows',
    label: 'No-shows',
    pick: (r) => r.noShows,
    format: (n) => `${fmtDec(n)}%`,
    subtitle: () => `${fmtDec(weighted((r) => r.noShows))}% of bookings were no-shows`,
    list: 'No-shows by region',
  },
  wait: {
    id: 'wait',
    label: 'Wait',
    pick: (r) => r.wait,
    format: (n) => `${fmtDec(n)} days`,
    subtitle: () => `${fmtDec(weighted((r) => r.wait))} days average wait`,
    list: 'Wait by region',
  },
};

export const METRIC_OPTIONS: ReadonlyArray<{ readonly value: MetricId; readonly label: string }> = [
  { value: 'bookings', label: 'Bookings' },
  { value: 'noshows', label: 'No-shows' },
  { value: 'wait', label: 'Wait' },
];

export const STEPS = 5;
const STEP_PERCENTS = [16, 33, 56, 77, 100] as const;
export const stepColorCss = (step: number) =>
  `color-mix(in oklch, oklch(0.72 0.12 250) ${STEP_PERCENTS[step] ?? 100}%, var(--bg))`;
export const stepColorOklch = (step: number) =>
  `oklch(0.72 0.12 250 / ${(STEP_PERCENTS[step] ?? 100) / 100})`;

export const HEX_W = 17.32;
const ROW_STEP = 15;
export const HEX_R = 9.4;
export const VIEW = { width: 77.94, height: 65 };
export const ZOOM = 2.1;

export const MARKER_SPOTS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [],
  [[0, 0]],
  [
    [-0.32, -0.28],
    [0.3, 0.28],
  ],
  [
    [-0.35, -0.35],
    [0.3, -0.08],
    [-0.05, 0.45],
  ],
  [
    [-0.35, -0.4],
    [0.35, -0.2],
    [-0.3, 0.3],
    [0.25, 0.48],
  ],
];

export type HexShape = {
  readonly d: string;
  readonly cx: number;
  readonly cy: number;
  readonly top: number;
};

function buildShapes(): ReadonlyArray<HexShape> {
  const raw = REGIONS.map((r) => {
    const cx = r.col * HEX_W;
    const cy = -((3 - r.row) * ROW_STEP + HEX_R);
    return Array.from({ length: 6 }, (_, k) => {
      const angle = (Math.PI / 180) * (60 * k - 30);
      return [cx + HEX_R * Math.cos(angle), cy - HEX_R * Math.sin(angle)] as const;
    });
  });

  const allPts = raw.flat();
  const minX = Math.min(...allPts.map((p) => p[0]));
  const maxX = Math.max(...allPts.map((p) => p[0]));
  const minY = Math.min(...allPts.map((p) => p[1]));
  const maxY = Math.max(...allPts.map((p) => p[1]));
  const scale = Math.min(VIEW.width / (maxX - minX), VIEW.height / (maxY - minY));
  const tx = (VIEW.width - scale * (maxX - minX)) / 2 - scale * minX;
  const ty = (VIEW.height - scale * (maxY - minY)) / 2 - scale * minY;

  return raw.map((pts) => {
    const projected = pts.map(([x, y]) => [x * scale + tx, y * scale + ty] as const);
    const xs = projected.map((p) => p[0]);
    const ys = projected.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const d = `${projected
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
      .join('')}Z`;
    return { d, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, top: y0 };
  });
}

export const SHAPES: ReadonlyArray<HexShape> = buildShapes();

export function ranked(metric: string): ReadonlyArray<number> {
  const id: MetricId =
    metric === 'noshows' || metric === 'wait' || metric === 'bookings' ? metric : 'bookings';
  const m = METRICS[id];
  return REGIONS.map((_, i) => i).toSorted((a, b) => {
    const rb = REGIONS[b];
    const ra = REGIONS[a];
    return (rb === undefined ? 0 : m.pick(rb)) - (ra === undefined ? 0 : m.pick(ra));
  });
}
