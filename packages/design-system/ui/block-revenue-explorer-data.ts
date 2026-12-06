export const BLUE = 'oklch(0.72 0.12 250)';
export const GREEN = 'oklch(0.74 0.13 150)';
export const CORAL = 'oklch(0.74 0.14 38)';
export const MINUS = '\u2212';

export const MONTHS = 24;
export const MIN_LEN = 3;
export const RANGES = [3, 6, 12, 24] as const;

export type SeriesId = 'new' | 'upgrades' | 'lost';

export const SERIES_INFO: ReadonlyArray<{
  readonly id: SeriesId;
  readonly label: string;
  readonly color: string;
}> = [
  { id: 'new', label: 'New', color: BLUE },
  { id: 'upgrades', label: 'Upgrades', color: GREEN },
  { id: 'lost', label: 'Lost', color: CORAL },
];

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function rng(seed: number) {
  let s = Math.trunc(seed) || 1;
  return () => {
    s = Math.trunc(s + 0x6d_2b_79_f5);
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export const monthDate = (i: number) => new Date(2024, 10 + i, 1);

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const fmtMonthYear = (d: Date) =>
  `${SHORT_MONTHS[d.getMonth()] ?? 'Jan'} ${d.getFullYear()}`;

export const fmtUsd = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
export const fmtSignedUsd = (n: number) => (n < 0 ? `${MINUS}${fmtUsd(n)}` : `+${fmtUsd(n)}`);
export const fmtPct = (n: number, digits = 1) => `${Math.abs(n).toFixed(digits)}%`;
export const pctChange = (now: number, prior: number) =>
  prior === 0 ? 0 : ((now - prior) / Math.abs(prior)) * 100;

const flow = (seed: number, wobble: number, prior: number, now: number): ReadonlyArray<number> => {
  const next = rng(seed);
  const raw = Array.from(
    { length: MONTHS },
    (_, i) =>
      (1 + (next() - 0.5) * 2 * wobble) *
      (i < 12 ? 0.8 + (0.2 * i) / 11 : 0.9 + (0.2 * (i - 12)) / 11),
  );
  const year = (from: number, total: number) => {
    const part = raw.slice(from, from + 12);
    const sum = part.reduce((a, b) => a + b, 0);
    const scaled = part.map((v) => Math.round((v / sum) * total));
    scaled[11] = total - scaled.slice(0, 11).reduce((a, b) => a + b, 0);
    return scaled;
  };
  return [...year(0, prior), ...year(12, now)];
};

export const added = flow(5, 0.28, 33_600, 51_357);
export const upgrades = flow(9, 0.3, 15_800, 24_332);
export const lost = flow(13, 0.25, 17_678, 26_648);

const mrr: Array<number> = [58_974];
for (let i = 0; i < MONTHS; i++) {
  mrr.push((mrr[i] ?? 0) + (added[i] ?? 0) + (upgrades[i] ?? 0) - (lost[i] ?? 0));
}

const sumOf = (xs: ReadonlyArray<number>, from: number, to: number) =>
  xs.slice(from, to + 1).reduce((a, b) => a + b, 0);

const churnOf = (from: number, to: number) => {
  let total = 0;
  for (let i = from; i <= to; i++) {
    const m = mrr[i] ?? 1;
    total += ((lost[i] ?? 0) / m) * 100;
  }
  return total / (to - from + 1);
};

export type WindowStats = {
  readonly len: number;
  readonly start: number;
  readonly end: number;
  readonly sumAdded: number;
  readonly sumUpgrades: number;
  readonly sumLost: number;
  readonly perMonth: number;
  readonly churn: number;
  readonly prior: { readonly perMonth: number; readonly churn: number } | null;
};

export const windowStats = (s: number, e: number): WindowStats => {
  const len = e - s + 1;
  const ps = Math.max(0, s - len);
  const mStart = mrr[s] ?? 0;
  const mEnd = mrr[e + 1] ?? 0;
  const mPs = mrr[ps] ?? 0;
  return {
    len,
    start: mStart,
    end: mEnd,
    sumAdded: sumOf(added, s, e),
    sumUpgrades: sumOf(upgrades, s, e),
    sumLost: sumOf(lost, s, e),
    perMonth: (mEnd - mStart) / len,
    churn: churnOf(s, e),
    prior: s === 0 ? null : { perMonth: (mStart - mPs) / (s - ps), churn: churnOf(ps, s - 1) },
  };
};

export type FlowRow = {
  readonly date: Date;
  readonly index: number;
  readonly added: number;
  readonly upgrades: number;
  readonly lost: number;
  readonly net: number;
  readonly prevNet: number | null;
  readonly prevDate: Date | null;
};

export type ExplorerGeometry = {
  readonly xAt: (i: number) => number;
  readonly yAt: (v: number) => number;
  readonly newFill: string;
  readonly newEdge: string;
  readonly upgradesFill: string;
  readonly upgradesEdge: string;
  readonly lostFill: string;
  readonly lostEdge: string;
  readonly netLine: string;
  readonly prevLine: string | null;
};

const linePath = (pts: ReadonlyArray<readonly [number, number]>) =>
  pts.length === 0 ? '' : `M ${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')}`;

const areaPath = (
  top: ReadonlyArray<readonly [number, number]>,
  bottom: ReadonlyArray<readonly [number, number]>,
) => {
  if (top.length === 0) {
    return '';
  }
  const fwd = top.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ');
  const bwd = [...bottom]
    .toReversed()
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' L ');
  return `M ${fwd} L ${bwd} Z`;
};

export function buildExplorerGeometry(
  rows: ReadonlyArray<FlowRow>,
  showNew: boolean,
  showUpgrades: boolean,
  bottom: number,
  top: number,
  width: number,
  height: number,
): ExplorerGeometry {
  const n = Math.max(1, rows.length - 1);
  const xAt = (i: number) => (i / n) * width;
  const span = Math.max(1, top - bottom);
  const yAt = (v: number) => height - ((v - bottom) / span) * height;

  const zeroPts = rows.map((_, i) => [xAt(i), yAt(0)] as const);
  const newTopPts = rows.map((r, i) => [xAt(i), yAt(r.added)] as const);
  const upBasePts = rows.map((r, i) => [xAt(i), yAt(showNew ? r.added : 0)] as const);
  const upTopPts = rows.map((r, i) => [xAt(i), yAt((showNew ? r.added : 0) + r.upgrades)] as const);
  const lostTopPts = rows.map((r, i) => [xAt(i), yAt(-r.lost)] as const);
  const netPts = rows.map((r, i) => [xAt(i), yAt(r.net)] as const);

  const prevSegments: Array<string> = [];
  let run: Array<readonly [number, number]> = [];
  for (const [i, r] of rows.entries()) {
    if (r.prevNet !== null) {
      run.push([xAt(i), yAt(r.prevNet)]);
    } else if (run.length > 1) {
      prevSegments.push(linePath(run));
      run = [];
    } else {
      run = [];
    }
  }
  if (run.length > 1) {
    prevSegments.push(linePath(run));
  }

  return {
    xAt,
    yAt,
    newFill: areaPath(newTopPts, zeroPts),
    newEdge: linePath(newTopPts),
    upgradesFill: showUpgrades ? areaPath(upTopPts, upBasePts) : '',
    upgradesEdge: showUpgrades ? linePath(upTopPts) : '',
    lostFill: areaPath(lostTopPts, zeroPts),
    lostEdge: linePath(lostTopPts),
    netLine: linePath(netPts),
    prevLine: prevSegments.length > 0 ? prevSegments.join(' ') : null,
  };
}

export const stripGeometry = () => {
  const lo = Math.min(...mrr.slice(1));
  const hi = Math.max(...mrr.slice(1));
  const pts = mrr
    .slice(1)
    .map((v, i) => [(i / (MONTHS - 1)) * 100, 92 - ((v - lo) / (hi - lo)) * 70] as const);
  const stripLine = `M ${pts.map(([px, py]) => `${px} ${py}`).join(' L ')}`;
  const stripFill = `${stripLine} L 100 100 L 0 100 Z`;
  return { stripLine, stripFill };
};
