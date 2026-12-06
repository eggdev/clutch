export const SCATTER_MONTHS = [
  'Nov 2025',
  'Dec 2025',
  'Jan 2026',
  'Feb 2026',
  'Mar 2026',
  'Apr 2026',
  'May 2026',
  'Jun 2026',
  'Jul 2026',
  'Aug 2026',
  'Sep 2026',
  'Oct 2026',
] as const;

export const SCATTER_LAST = SCATTER_MONTHS.length - 1;

export type ScatterChannelId = 'all' | 'referrals' | 'search' | 'events';

export type ScatterMonthRow = {
  readonly spend: number;
  readonly won: number;
  readonly gross: number;
  readonly months: number;
};

const allSpend = [
  51_910, 54_170, 63_730, 57_010, 58_300, 59_530, 54_530, 51_970, 57_570, 58_780, 65_010, 65_520,
];
const allWon = [29, 28, 35, 32, 35, 38, 38, 37, 41, 39, 43, 43];
const allPayback = [14.2, 15.3, 14.7, 14.6, 13.9, 12.9, 11.8, 11.2, 10.8, 11.3, 11.2, 11.3];
const allGross = allSpend.map((s, i) => Math.round(s / (allWon[i] ?? 1) / (allPayback[i] ?? 1)));

const refWon = [9, 8, 10, 9, 11, 11, 12, 12, 13, 12, 13, 13];
const refCost = [820, 835, 810, 790, 780, 770, 760, 765, 775, 790, 780, 770];
const searchWon = [11, 11, 14, 13, 14, 15, 15, 15, 17, 16, 18, 18];
const eventCost = [2400, 2480, 2350, 2390, 2330, 2300, 2280, 2290, 2310, 2330, 2300, 2290];

const eventsWon = allWon.map((w, i) => w - (refWon[i] ?? 0) - (searchWon[i] ?? 0));
const refSpend = refWon.map((w, i) => w * (refCost[i] ?? 0));
const eventsSpend = eventsWon.map((w, i) => w * (eventCost[i] ?? 0));
const searchSpend = allSpend.map((s, i) => s - (refSpend[i] ?? 0) - (eventsSpend[i] ?? 0));

const buildSeries = (
  spend: ReadonlyArray<number>,
  won: ReadonlyArray<number>,
  grossFactor: number,
): ReadonlyArray<ScatterMonthRow> =>
  spend.map((s, i) => {
    const w = won[i] ?? 1;
    const gross = Math.round((allGross[i] ?? 0) * grossFactor);
    return { spend: s, won: w, gross, months: s / w / gross };
  });

export const SCATTER_CHANNELS: Record<
  ScatterChannelId,
  { readonly label: string; readonly rows: ReadonlyArray<ScatterMonthRow> }
> = {
  all: {
    label: 'all channels',
    rows: allSpend.map((s, i) => ({
      spend: s,
      won: allWon[i] ?? 1,
      gross: allGross[i] ?? 0,
      months: allPayback[i] ?? 0,
    })),
  },
  referrals: { label: 'referrals', rows: buildSeries(refSpend, refWon, 0.93) },
  search: { label: 'search ads', rows: buildSeries(searchSpend, searchWon, 1.05) },
  events: { label: 'events', rows: buildSeries(eventsSpend, eventsWon, 1) },
};

export const SCATTER_CHANNEL_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'referrals', label: 'Referrals' },
  { value: 'search', label: 'Search ads' },
  { value: 'events', label: 'Events' },
] as const;

export const SCATTER_TARGET_COST = 1500;
export const SCATTER_TARGET_MONTHS = 12;

export const scatterCost = (r: ScatterMonthRow) => r.spend / r.won;
export const scatterInTarget = (r: ScatterMonthRow) =>
  Math.round(scatterCost(r)) < SCATTER_TARGET_COST && r.months <= SCATTER_TARGET_MONTHS;

export const SCATTER_X = { lo: 300, hi: 2700, ticks: [300, 900, 1500, 2100, 2700] } as const;
export const SCATTER_Y = { lo: 2, hi: 22, ticks: [22, 17, 12, 7, 2] } as const;
export const scatterPx = (c: number) => ((c - SCATTER_X.lo) / (SCATTER_X.hi - SCATTER_X.lo)) * 100;
export const scatterPy = (m: number) => ((SCATTER_Y.hi - m) / (SCATTER_Y.hi - SCATTER_Y.lo)) * 100;

export const SCATTER_SKY = 'oklch(0.75 0.14 235)';
export const SCATTER_GOOD = 'oklch(0.8 0.13 152)';
export const SCATTER_BAD = 'oklch(0.8 0.12 45)';
export const SCATTER_ZONE_BG = 'oklch(0.76 0.15 152 / 0.14)';

const intFormat = new Intl.NumberFormat('en-US');
const usdFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
export const fmtInt = (n: number) => intFormat.format(n);
export const fmtUsd = (n: number) => usdFormat.format(Math.round(n));
export const fmtDec = (n: number, d = 1) => n.toFixed(d);

export function resolveScatterChannel(id: string): ScatterChannelId {
  if (id === 'referrals' || id === 'search' || id === 'events') {
    return id;
  }
  return 'all';
}
