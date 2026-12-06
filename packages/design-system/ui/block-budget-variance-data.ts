export type PeriodId = 'month' | 'quarter' | 'ytd';

/** The three periods the picker offers. */
export const PERIODS: ReadonlyArray<{ readonly value: PeriodId; readonly label: string }> = [
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'ytd', label: 'Year to date' },
];

/** Budgets are monthly: a quarter is four months, the year to date ten. */
const MONTHS: Readonly<Record<PeriodId, number>> = { month: 1, quarter: 4, ytd: 10 };
const COLUMN: Readonly<Record<PeriodId, 0 | 1 | 2>> = { month: 0, quarter: 1, ytd: 2 };

export const PERIOD_NAME: Readonly<Record<PeriodId, string>> = {
  month: 'October 2026',
  quarter: 'July to October 2026',
  ytd: 'January to October 2026',
};

export const isPeriod = (value: string): value is PeriodId =>
  value === 'month' || value === 'quarter' || value === 'ytd';

export type Line = {
  readonly name: string;
  readonly budget: number;
  /** Month, quarter, year to date. */
  readonly actual: readonly [number, number, number];
};

export type Team = {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly lines: ReadonlyArray<Line>;
};

/** The data colors: a team's bar, the part of a bar past its budget and the ink of the variance. */
const BAR_BLUE = 'oklch(0.707 0.165 254.6)';
export const BAR_OVER = 'oklch(0.8 0.12 45)';
export const INK_UNDER = 'oklch(0.8 0.13 152)';
export const INK_OVER = 'oklch(0.8 0.12 45)';

export const TEAMS: ReadonlyArray<Team> = [
  {
    id: 'product',
    name: 'Product and engineering',
    color: BAR_BLUE,
    lines: [
      { name: 'Salaries and benefits', budget: 612_000, actual: [593_640, 2_425_500, 5_997_600] },
      { name: 'Cloud hosting', budget: 84_000, actual: [101_600, 383_000, 907_200] },
      { name: 'Contractors', budget: 46_000, actual: [40_500, 187_700, 437_000] },
      { name: 'Tools and licences', budget: 21_000, actual: [21_840, 81_500, 195_300] },
    ],
  },
  {
    id: 'success',
    name: 'Clinic success',
    color: 'oklch(0.78 0.12 150)',
    lines: [
      { name: 'Salaries and benefits', budget: 238_000, actual: [242_770, 961_500, 2_356_200] },
      { name: 'Onboarding visits', budget: 31_000, actual: [42_160, 151_300, 344_100] },
      { name: 'Support software', budget: 12_500, actual: [11_750, 48_000, 122_500] },
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    color: 'oklch(0.76 0.14 38)',
    lines: [
      { name: 'Paid search', budget: 96_000, actual: [77_760, 337_900, 883_200] },
      { name: 'Events and trade shows', budget: 38_000, actual: [16_000, 199_100, 402_800] },
      { name: 'Salaries and benefits', budget: 174_000, actual: [172_280, 682_100, 1_687_800] },
    ],
  },
  {
    id: 'operations',
    name: 'Operations',
    color: 'oklch(0.76 0.12 290)',
    lines: [
      { name: 'Office rent', budget: 58_000, actual: [58_000, 232_000, 580_000] },
      { name: 'Insurance', budget: 17_000, actual: [19_000, 74_100, 176_800] },
      { name: 'Legal and audit', budget: 26_000, actual: [16_400, 88_400, 306_800] },
    ],
  },
  {
    id: 'people',
    name: 'People',
    color: 'oklch(0.78 0.13 350)',
    lines: [
      { name: 'Hiring fees', budget: 44_000, actual: [65_100, 209_400, 400_400] },
      { name: 'Training', budget: 15_000, actual: [10_650, 46_200, 129_000] },
      { name: 'Team events', budget: 9000, actual: [4950, 32_400, 86_400] },
    ],
  },
];

/** `$840.0`, `$757.6K`, `$1.49M`. */
export function money(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) {
    return `$${(Math.round(a / 10_000) / 100).toFixed(2)}M`;
  }
  if (a >= 1000) {
    return `$${(Math.round(a / 100) / 10).toFixed(1)}K`;
  }
  return `$${a.toFixed(1)}`;
}

export type Figures = {
  readonly actual: number;
  readonly budget: number;
  readonly variance: number;
  /** Variance as a share of the budget, in percent, unsigned. */
  readonly pct: number;
  readonly over: boolean;
};

export const figuresOf = (actual: number, budget: number): Figures => ({
  actual,
  budget,
  variance: actual - budget,
  pct: (Math.abs(actual - budget) / budget) * 100,
  over: actual > budget,
});

const sum = (values: ReadonlyArray<number>): number => values.reduce((a, b) => a + b, 0);

export const teamFigures = (team: Team, period: PeriodId): Figures =>
  figuresOf(
    sum(team.lines.map((l) => l.actual[COLUMN[period]])),
    sum(team.lines.map((l) => l.budget)) * MONTHS[period],
  );

export const lineFigures = (line: Line, period: PeriodId): Figures =>
  figuresOf(line.actual[COLUMN[period]], line.budget * MONTHS[period]);

/** `+$12.3K` or `-$4.5K`: the variance with its sign. */
export const signed = (f: Figures): string => `${f.variance < 0 ? '-' : '+'}${money(f.variance)}`;

/** What a screen reader says for a row: the name, spend against budget and the variance. */
export const summary = (f: Figures, name: string): string =>
  `${name}, ${money(f.actual)} of ${money(f.budget)}, ${money(f.variance)} ${f.over ? 'over' : 'under'} budget`;

/** The track runs to 125% of the budget, with a tick at the budget itself. */
const TRACK_MAX = 1.25;
/** Where the budget tick sits on the track, in percent. */
export const TICK_AT = 80;

/** The filled share up to the budget and the share past it, each in percent of the track. */
export function barShares(ratio: number): { readonly fill: number; readonly over: number } {
  return {
    fill: (Math.min(ratio, 1) / TRACK_MAX) * 100,
    over: (Math.max(0, Math.min(ratio, TRACK_MAX) - 1) / TRACK_MAX) * 100,
  };
}

/** The labels over the track: 0%, 50% and 100% of the budget, and the end of the track at 125%. */
export const AXIS: ReadonlyArray<{
  readonly label: string;
  readonly at: number;
  readonly align: 'start' | 'center' | 'end';
}> = [
  { label: '0%', at: 0, align: 'start' },
  { label: '50%', at: 40, align: 'center' },
  { label: '100%', at: 80, align: 'center' },
  { label: '125%', at: 100, align: 'end' },
];
