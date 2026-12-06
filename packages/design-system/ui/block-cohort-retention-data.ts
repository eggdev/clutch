export const COHORT_BLUE = 'oklch(0.71 0.14 252)';

export const COHORTS = [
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

export const COHORT_MONTHS = 9;

const allSize = [86, 89, 83, 98, 110, 93, 118, 122, 135];
const selfSize = [64, 71, 58, 77, 83, 69, 88, 94, 102];

const allKept: ReadonlyArray<ReadonlyArray<number>> = [
  [86, 67, 64, 60, 57, 54, 51, 49, 46],
  [89, 71, 66, 62, 59, 57, 53, 50],
  [83, 67, 63, 59, 55, 52, 49],
  [98, 80, 77, 72, 67, 63],
  [110, 90, 84, 80, 76],
  [93, 74, 69, 65],
  [118, 98, 92],
  [122, 99],
  [135],
];

const selfKept: ReadonlyArray<ReadonlyArray<number>> = [
  [64, 48, 45, 42, 39, 37, 35, 33, 31],
  [71, 55, 51, 47, 44, 42, 39, 36],
  [58, 45, 42, 39, 36, 34, 32],
  [77, 60, 57, 53, 49, 46],
  [83, 65, 60, 57, 54],
  [69, 52, 48, 45],
  [88, 69, 64],
  [94, 73],
  [102],
];

export type CohortSegment = {
  readonly id: string;
  readonly label: string;
  readonly size: ReadonlyArray<number>;
  readonly kept: ReadonlyArray<ReadonlyArray<number>>;
};

const DEFAULT_COHORT_SEGMENT: CohortSegment = {
  id: 'all',
  label: 'All',
  size: allSize,
  kept: allKept,
};

const COHORT_SEGMENTS: ReadonlyArray<CohortSegment> = [
  DEFAULT_COHORT_SEGMENT,
  { id: 'self', label: 'Self-serve', size: selfSize, kept: selfKept },
  {
    id: 'sales',
    label: 'Sales-led',
    size: allSize.map((n, i) => n - (selfSize[i] ?? 0)),
    kept: allKept.map((row, i) => row.map((c, m) => c - (selfKept[i]?.[m] ?? 0))),
  },
];

export const COHORT_SEGMENT_OPTIONS = COHORT_SEGMENTS.map((s) => ({
  value: s.id,
  label: s.label,
}));

export const COHORT_VIEW_OPTIONS = [
  { value: 'heatmap', label: 'Heatmap' },
  { value: 'curves', label: 'Curves' },
] as const;

export const COHORT_SHADES = [
  { label: '<40%', color: 'rgb(19, 24, 31)' },
  { label: '40%', color: 'rgb(24, 34, 46)' },
  { label: '55%', color: 'rgb(30, 44, 60)' },
  { label: '70%', color: 'rgb(37, 58, 79)' },
  { label: '85%+', color: 'rgb(44, 72, 98)' },
] as const;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const intFormat = new Intl.NumberFormat('en-US');
export const fmtInt = (n: number) => intFormat.format(n);
export const fmtPct = (v: number, d = 1) => `${v.toFixed(d)}%`;
export const roundedPct = (pct: number) => `${Math.round(pct)}%`;

export const shadeOf = (pct: number) => {
  if (pct >= 85) {
    return COHORT_SHADES[4].color;
  }
  if (pct >= 70) {
    return COHORT_SHADES[3].color;
  }
  if (pct >= 55) {
    return COHORT_SHADES[2].color;
  }
  if (pct >= 40) {
    return COHORT_SHADES[1].color;
  }
  return COHORT_SHADES[0].color;
};

export function segmentById(id: string): CohortSegment {
  return COHORT_SEGMENTS.find((s) => s.id === id) ?? DEFAULT_COHORT_SEGMENT;
}

export function pctOf(seg: CohortSegment, cohort: number, month: number): number {
  const kept = seg.kept[cohort]?.[month] ?? 0;
  const size = seg.size[cohort] ?? 1;
  return (kept / size) * 100;
}

export function afterMonths(seg: CohortSegment, month: number) {
  let kept = 0;
  let size = 0;
  for (const [i, row] of seg.kept.entries()) {
    const val = row[month];
    if (val !== undefined) {
      kept += val;
      size += seg.size[i] ?? 0;
    }
  }
  return { kept, size, pct: size === 0 ? 0 : (kept / size) * 100 };
}

export const curveYOf = (pct: number) => (100 - pct) / 80;
export const curveXOf = (month: number) => month / (COHORT_MONTHS - 1);

export function curveGeoFor(segmentId: string): ReadonlyArray<ReadonlyArray<number>> {
  const seg = segmentById(segmentId);
  return seg.kept.map((row, i) => row.map((_, m) => curveYOf(pctOf(seg, i, m))));
}
