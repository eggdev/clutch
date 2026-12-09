export const MARKET_MIN_WINDOW = 8;
export const MARKET_RANGES: ReadonlyArray<readonly [string, number]> = [
  ['1M', 22],
  ['3M', 65],
  ['6M', 130],
  ['1Y', 250],
];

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

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** An ISO day as a local date, so it reads the same day in every time zone. */
export const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Prices, changes, volumes and days in the caller's locale and currency. */
export function marketFormats(locale: string | undefined, currency: string) {
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const change = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: 'always',
  });
  const pct = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: 'always',
  });
  const volume = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const monthDay = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
  return {
    money: (n: number) => money.format(n),
    change: (n: number) => change.format(n),
    pct: (n: number) => pct.format(n / 100),
    volume: (n: number) => volume.format(n),
    plain: (n: number) => plain.format(n),
    monthDay: (d: Date) => monthDay.format(d),
  };
}
export type MarketFormats = ReturnType<typeof marketFormats>;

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

export function sharesError(text: string, maxShares: number, max: string): string | null {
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
  if (n > maxShares) {
    return `Orders are limited to ${max} shares.`;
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
