import { rng } from '@repo/design-system/ui/block-random';
import { Schema } from 'effect';

export const MARKET_GREEN = 'oklch(0.8 0.14 152)';
export const MARKET_CORAL = 'oklch(0.78 0.12 40)';
export const MARKET_PURPLE = 'oklch(0.76 0.13 295)';

export const MARKET_DAYS = 250;
export const MARKET_MIN_WINDOW = 8;
export const MARKET_RANGES: ReadonlyArray<readonly [string, number]> = [
  ['1M', 22],
  ['3M', 65],
  ['6M', 130],
  ['1Y', 250],
];

type MarketSpec = {
  readonly id: string;
  readonly short: string;
  readonly long: string;
  readonly price: number;
  readonly pct: number;
  readonly seed: number;
  readonly volume: number;
  readonly anchors: ReadonlyArray<readonly [number, number]>;
  readonly sigma: number;
  readonly open: number | null;
  readonly high: number | null;
  readonly low: number | null;
};

type MarketCandle = {
  readonly date: Date;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
};

export type MarketBook = {
  readonly spec: MarketSpec;
  readonly prev: number;
  readonly candles: ReadonlyArray<MarketCandle>;
};

export type MarketRow = {
  readonly date: Date;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
  readonly ma10: number | null;
  readonly ma40: number | null;
};

export const MarketOrderSchema = Schema.Struct({
  id: Schema.Number,
  side: Schema.String,
  symbol: Schema.String,
  shares: Schema.Number,
  price: Schema.Number,
  kind: Schema.String,
  status: Schema.String,
});
export type MarketOrder = typeof MarketOrderSchema.Type;

const genericAnchors = (p: number, k: number): ReadonlyArray<readonly [number, number]> => [
  [0, p * (0.84 + 0.02 * k)],
  [80, p * (0.93 - 0.02 * k)],
  [160, p * (0.9 + 0.03 * k)],
  [220, p * (1.03 - 0.02 * k)],
  [249, p],
];

const MARKET_SPECS: ReadonlyArray<MarketSpec> = [
  {
    id: 'FERN',
    short: 'Fernhill Health',
    long: 'Fernhill Health, Northbridge exchange',
    price: 182.85,
    pct: -0.2346,
    seed: 7,
    volume: 49.6,
    sigma: 0.0075,
    open: 183.43,
    high: 184.2,
    low: 182.85,
    anchors: [
      [0, 138],
      [60, 146],
      [120, 156],
      [165, 166],
      [185, 171.3],
      [190, 171.4],
      [196, 172.7],
      [202, 173],
      [206, 173.2],
      [210, 172.4],
      [213, 175],
      [216, 176.4],
      [218, 177.7],
      [221, 178],
      [225, 178.3],
      [227, 179.6],
      [231, 181.4],
      [232, 184],
      [234, 184.3],
      [236, 184],
      [238, 182.8],
      [240, 182.2],
      [243, 183.2],
      [246, 182.8],
      [249, 182.85],
    ],
  },
  {
    id: 'MDBK',
    short: 'Meadowbrook Care',
    long: 'Meadowbrook Care',
    price: 58.28,
    pct: 0.53,
    seed: 19,
    volume: 12.4,
    sigma: 0.011,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(58.28, 0),
  },
  {
    id: 'ORCD',
    short: 'Orchard Diagnostics',
    long: 'Orchard Diagnostics',
    price: 31.15,
    pct: 1.2,
    seed: 31,
    volume: 8.1,
    sigma: 0.013,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(31.15, 1),
  },
  {
    id: 'QYSD',
    short: 'Quayside Dental',
    long: 'Quayside Dental',
    price: 104.81,
    pct: -1.38,
    seed: 43,
    volume: 6.7,
    sigma: 0.012,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(104.81, -1),
  },
  {
    id: 'NGLB',
    short: 'Northgate Labs',
    long: 'Northgate Labs',
    price: 13.9,
    pct: -0.81,
    seed: 57,
    volume: 3.3,
    sigma: 0.015,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(13.9, 2),
  },
];

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const END_DATE = new Date(2025, 9, 31);
const DATES: ReadonlyArray<Date> = Array.from(
  { length: MARKET_DAYS },
  (_, i) =>
    new Date(
      END_DATE.getFullYear(),
      END_DATE.getMonth(),
      END_DATE.getDate() - (MARKET_DAYS - 1 - i),
    ),
);

function trendAt(anchors: ReadonlyArray<readonly [number, number]>, i: number): number {
  for (let k = 1; k < anchors.length; k++) {
    const a1 = anchors[k];
    const a0 = anchors[k - 1];
    if (a1 === undefined || a0 === undefined) {
      continue;
    }
    const [x1, y1] = a1;
    const [x0, y0] = a0;
    if (i <= x1) {
      return y0 + ((y1 - y0) * (i - x0)) / (x1 - x0 || 1);
    }
  }
  return anchors.at(-1)?.[1] ?? 0;
}

function buildBook(spec: MarketSpec): MarketBook {
  const rand = rng(spec.seed * 7919);
  const prev = round2(spec.price / (1 + spec.pct / 100));
  const closes: Array<number> = [];
  let wobble = 0;
  for (let i = 0; i < MARKET_DAYS; i++) {
    const base = trendAt(spec.anchors, i);
    wobble = wobble * 0.55 + (rand() - 0.5) * 2 * spec.sigma * base;
    let closeVal = base + wobble;
    if (i === MARKET_DAYS - 1) {
      closeVal = spec.price;
    } else if (i === MARKET_DAYS - 2) {
      closeVal = prev;
    }
    closes.push(round2(closeVal));
  }
  const candles: Array<MarketCandle> = closes.map((close, i) => {
    const before = i === 0 ? close * 0.998 : (closes[i - 1] ?? close);
    const last = i === MARKET_DAYS - 1;
    const open = last
      ? (spec.open ?? round2(prev * 1.001))
      : round2(before + (rand() - 0.5) * spec.sigma * close * 0.5);
    const reach = spec.sigma * close;
    const high = last
      ? (spec.high ?? round2(Math.max(open, close) * 1.003))
      : round2(Math.max(open, close) + rand() * reach * 0.8);
    const low = last
      ? (spec.low ?? round2(Math.min(open, close) * 0.997))
      : round2(Math.min(open, close) - rand() * reach * 0.8);
    const move = Math.abs(close - open) / (spec.sigma * close);
    const volume = last
      ? spec.volume
      : spec.volume * (0.62 + 0.55 * rand()) * (1 + 0.18 * Math.min(move, 3));
    return { date: DATES[i] ?? END_DATE, open, high, low, close, volume };
  });
  return { spec, prev, candles };
}

export const MARKET_BOOKS: ReadonlyArray<MarketBook> = MARKET_SPECS.map(buildBook);

export const fmtMoney = (n: number) => `$${n.toFixed(2)}`;
export const fmtMillions = (n: number) => `${n.toFixed(1)}M`;
const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
export const fmtMarketMonthDay = (d: Date) => monthDayFmt.format(d);
export const fmtUsd2 = (n: number) =>
  `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const capWord = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function startHistory(b: MarketBook): ReadonlyArray<number> {
  const rand = rng(b.spec.seed * 31);
  const out: Array<number> = [];
  let v = b.prev;
  for (let i = 0; i < 30; i++) {
    v += (rand() - 0.5) * 0.012 * b.spec.price + (b.spec.price - v) * 0.06;
    out.push(v);
  }
  out.push(b.spec.price);
  return out.map(round2);
}

export const symbolIndex = (id: string) =>
  Math.max(
    0,
    MARKET_SPECS.findIndex((s) => s.id === id),
  );

export function nicePriceTicks(lo: number, hi: number): ReadonlyArray<number> {
  const raw = (hi - lo) / 2.5;
  const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
  const step = steps.find((s) => s >= raw) ?? 100;
  const out: Array<number> = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    out.push(Math.round(v * 100) / 100);
  }
  return out;
}

const MAX_SHARES = 100_000;

export function sharesError(text: string): string | null {
  if (text.trim() === '') {
    return 'Enter a number of shares.';
  }
  const n = Number(text);
  if (!Number.isFinite(n)) {
    return 'Shares must be a number.';
  }
  if (!Number.isInteger(n)) {
    return 'Shares must be a whole number.';
  }
  if (n < 1) {
    return 'Shares must be at least 1.';
  }
  if (n > MAX_SHARES) {
    return 'Orders are limited to 100,000 shares.';
  }
  return null;
}

export function limitError(text: string): string | null {
  if (text.trim() === '') {
    return 'Enter a limit price.';
  }
  const n = Number(text);
  if (!Number.isFinite(n)) {
    return 'The limit price must be a number.';
  }
  if (n <= 0) {
    return 'The limit price must be above zero.';
  }
  if (!/^\d+(\.\d{1,2})?$/u.test(text.trim())) {
    return 'Use at most two decimal places.';
  }
  return null;
}
