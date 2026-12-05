export type Margin = { top: number; right: number; bottom: number; left: number };
export type Domain = readonly [number, number];
export type TimeDomain = readonly [Date, Date];
export type Scale = ((value: number) => number) & {
  domain: Domain;
  range: readonly [number, number];
};
export type TimeScale = ((value: Date) => number) & {
  domain: TimeDomain;
  range: readonly [number, number];
  invert: (pixel: number) => Date;
};

const DEFAULT_MARGIN: Margin = { top: 40, right: 40, bottom: 40, left: 40 };

export function linearScale(domain: Domain, range: readonly [number, number]): Scale {
  const span = domain[1] - domain[0];
  return Object.assign(
    (value: number) =>
      span === 0
        ? (range[0] + range[1]) / 2
        : range[0] + ((value - domain[0]) / span) * (range[1] - range[0]),
    { domain, range },
  );
}

export function timeScale(domain: TimeDomain, range: readonly [number, number]): TimeScale {
  const start = domain[0].getTime();
  const span = domain[1].getTime() - start;
  return Object.assign(
    (value: Date) =>
      span === 0
        ? (range[0] + range[1]) / 2
        : range[0] + ((value.getTime() - start) / span) * (range[1] - range[0]),
    {
      domain,
      range,
      invert: (pixel: number) =>
        new Date(span === 0 ? start : start + ((pixel - range[0]) / (range[1] - range[0])) * span),
    },
  );
}

export function chartMargins(width: number, height: number, margin: Partial<Margin> = {}) {
  const resolved = { ...DEFAULT_MARGIN, ...margin };
  return {
    margin: resolved,
    innerWidth: Math.max(0, width - resolved.left - resolved.right),
    innerHeight: Math.max(0, height - resolved.top - resolved.bottom),
  };
}

/** Source time-series domain: zero anchored for nonnegative data, padded 5% for negatives. */
export function timeSeriesYDomain(values: ReadonlyArray<number>): Domain {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (Number.isFinite(value)) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  if (!Number.isFinite(min)) {
    return [0, 110];
  }
  if (min >= 0) {
    return [0, (max > 0 ? max : 100) * 1.1];
  }
  const padding = (max - min) * 0.05 || 1;
  return [min - padding, max + padding];
}

export function dateValue(value: unknown): Date | null {
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  }
  return date && Number.isFinite(date.getTime()) ? date : null;
}

export function timeDomain<T extends Record<string, unknown>>(
  data: ReadonlyArray<T>,
  xKey: string,
): TimeDomain {
  const values = data
    .map((row) => dateValue(row[xKey]))
    .filter((date): date is Date => date !== null);
  if (values.length === 0) {
    return [new Date(0), new Date(1)];
  }
  const first = values[0];
  if (!first) {
    return [new Date(0), new Date(1)];
  }
  let lo = first.getTime();
  let hi = lo;
  for (const value of values) {
    lo = Math.min(lo, value.getTime());
    hi = Math.max(hi, value.getTime());
  }
  if (lo === hi) {
    lo -= 12 * 60 * 60 * 1000;
    hi += 12 * 60 * 60 * 1000;
  }
  return [new Date(lo), new Date(hi)];
}
