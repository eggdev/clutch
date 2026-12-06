export type WaterfallKind = 'new' | 'upgrades' | 'returned' | 'downgrades' | 'left';

type WaterfallAccount = {
  readonly name: string;
  readonly plan: string;
  /** The change in monthly revenue, in dollars. */
  readonly amount: number;
};

type MonthData = {
  readonly id: string;
  readonly label: string;
  readonly sentence: string;
  readonly start: number;
  readonly accounts: Readonly<Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>>;
};

const a = (name: string, plan: string, amount: number): WaterfallAccount => ({
  name,
  plan,
  amount,
});

const MONTHS: ReadonlyArray<MonthData> = [
  {
    id: 'jul',
    label: 'Jul',
    sentence: 'July 2026',
    start: 14_820,
    accounts: {
      new: [
        a('Ainsley Physio', 'Group', 399),
        a('Bramble Dental', 'Group', 399),
        a('Cobham Clinic', 'Practice', 149),
        a('Dunmore Eye Care', 'Practice', 149),
        a('Everleigh Health', 'Solo', 99),
      ],
      upgrades: [
        a('Farrow Clinic', 'Group', 250),
        a('Gresham Dental', 'Practice', 121),
        a('Harlow Physio', 'Practice', 100),
      ],
      returned: [a('Ingleby Clinic', 'Practice', 149)],
      downgrades: [a('Jessop Dental', 'Practice', -250), a('Kirkby Health', 'Solo', -61)],
      left: [
        a('Marlow Valley Clinic', 'Group', -399),
        a('Kestrel Health', 'Practice', -149),
        a('Larchwood Physio', 'Solo', -49),
      ],
    },
  },
  {
    id: 'aug',
    label: 'Aug',
    sentence: 'August 2026',
    start: 15_727,
    accounts: {
      new: [
        a('Lindfield Clinic', 'Group', 399),
        a('Merrow Dental', 'Practice', 149),
        a('Nettleton Physio', 'Practice', 149),
        a('Oakhurst Podiatry', 'Solo', 97),
      ],
      upgrades: [
        a('Pemberley Dental', 'Group', 250),
        a('Quarry Lane Clinic', 'Practice', 149),
        a('Ravensworth Health', 'Practice', 80),
      ],
      returned: [a('Saltmarsh Clinic', 'Practice', 149), a('Thornley Physio', 'Solo', 49)],
      downgrades: [a('Underhill Dental', 'Solo', -50), a('Vale Road Health', 'Solo', -49)],
      left: [a('Ashdown Therapy', 'Practice', -149), a('Birchfield Dental', 'Solo', -49)],
    },
  },
  {
    id: 'sep',
    label: 'Sep',
    sentence: 'September 2026',
    start: 16_901,
    accounts: {
      new: [
        a('Calder Physio', 'Group', 399),
        a('Dovecote Clinic', 'Practice', 149),
        a('Elmstead Eye Care', 'Practice', 149),
        a('Fenwick Road Practice', 'Solo', 49),
      ],
      upgrades: [
        a('Hollin Dental', 'Group', 250),
        a('Ivybridge Clinic', 'Practice', 179),
        a('Juniper Physio', 'Practice', 100),
      ],
      returned: [a('Jasper Lane Surgery', 'Solo', 49)],
      downgrades: [a('Kingsmead Clinic', 'Practice', -250), a('Lowfield Health', 'Solo', -100)],
      left: [
        a('Moorgate Family Clinic', 'Group', -399),
        a('Oldacre Dental', 'Practice', -149),
        a('Northbrook Podiatry', 'Solo', -49),
        a('Penrose Podiatry', 'Solo', -49),
      ],
    },
  },
];

export const WATERFALL_KINDS: ReadonlyArray<{
  readonly kind: WaterfallKind;
  readonly label: string;
  readonly title: string;
}> = [
  { kind: 'new', label: 'New', title: 'New accounts' },
  { kind: 'upgrades', label: 'Upgrades', title: 'Accounts that upgraded' },
  { kind: 'returned', label: 'Returned', title: 'Accounts that returned' },
  { kind: 'downgrades', label: 'Downgrades', title: 'Accounts that downgraded' },
  { kind: 'left', label: 'Left', title: 'Accounts that left' },
];

const sumAccounts = (xs: ReadonlyArray<WaterfallAccount>) => xs.reduce((s, x) => s + x.amount, 0);

const sortByMagnitude = (parts: ReadonlyArray<MonthData>, kind: WaterfallKind) =>
  parts
    .flatMap((m) => m.accounts[kind])
    .toSorted((x, y) => Math.abs(y.amount) - Math.abs(x.amount));

export type WaterfallPeriod = {
  readonly id: string;
  readonly label: string;
  readonly sentence: string;
  readonly start: number;
  readonly end: number;
  readonly accounts: Readonly<Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>>;
  readonly amounts: Readonly<Record<WaterfallKind, number>>;
};

const periodOf = (
  id: string,
  label: string,
  sentence: string,
  parts: ReadonlyArray<MonthData>,
): WaterfallPeriod => {
  const accounts: Readonly<Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>> = {
    new: sortByMagnitude(parts, 'new'),
    upgrades: sortByMagnitude(parts, 'upgrades'),
    returned: sortByMagnitude(parts, 'returned'),
    downgrades: sortByMagnitude(parts, 'downgrades'),
    left: sortByMagnitude(parts, 'left'),
  };
  const amounts: Readonly<Record<WaterfallKind, number>> = {
    new: sumAccounts(accounts.new),
    upgrades: sumAccounts(accounts.upgrades),
    returned: sumAccounts(accounts.returned),
    downgrades: sumAccounts(accounts.downgrades),
    left: sumAccounts(accounts.left),
  };
  const start = parts[0]?.start ?? 0;
  const end =
    start + amounts.new + amounts.upgrades + amounts.returned + amounts.downgrades + amounts.left;
  return { id, label, sentence, start, end, accounts, amounts };
};

export const WATERFALL_PERIODS: ReadonlyArray<WaterfallPeriod> = [
  ...MONTHS.map((m) => periodOf(m.id, m.label, m.sentence, [m])),
  periodOf('q3', 'Q3', 'the third quarter of 2026', MONTHS),
];

export type WaterfallStep = {
  readonly id: 'start' | WaterfallKind | 'end';
  readonly label: string;
  readonly from: number;
  readonly to: number;
  readonly amount: number;
  readonly tone: 'total' | 'gain' | 'loss';
};

export const stepsOf = (p: WaterfallPeriod): ReadonlyArray<WaterfallStep> => {
  const out: Array<WaterfallStep> = [
    { id: 'start', label: 'Start', from: 0, to: p.start, amount: p.start, tone: 'total' },
  ];
  let run = p.start;
  for (const { kind, label } of WATERFALL_KINDS) {
    const amount = p.amounts[kind];
    out.push({
      id: kind,
      label,
      from: run,
      to: run + amount,
      amount,
      tone: amount >= 0 ? 'gain' : 'loss',
    });
    run += amount;
  }
  out.push({ id: 'end', label: 'End', from: 0, to: run, amount: run, tone: 'total' });
  return out;
};

/** A step size from the 1, 2, 5 series. */
export const niceStep = (raw: number): number => {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  let mult = 10;
  if (f < 1.5) {
    mult = 1;
  } else if (f < 3.5) {
    mult = 2;
  } else if (f < 7.5) {
    mult = 5;
  }
  return mult * pow;
};

export const WATERFALL_COLORS = {
  total: 'rgb(98, 100, 109)',
  gain: 'rgb(104, 202, 128)',
  loss: 'rgb(255, 137, 98)',
} as const;

export const WATERFALL_MAX_ROWS = 8;

const MINUS = '−';
const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const fmtUsd = (n: number): string =>
  `${n < 0 ? MINUS : ''}$${intFmt.format(Math.abs(Math.round(n)))}`;

export const fmtSignedUsd = (n: number): string =>
  `${n < 0 ? MINUS : '+'}$${intFmt.format(Math.abs(Math.round(n)))}`;

export const fmtPct = (n: number, digits = 1): string =>
  `${n < 0 ? MINUS : ''}${Math.abs(n).toFixed(digits)}%`;

export const fmtSignedPct = (n: number, digits = 1): string =>
  `${n < 0 ? MINUS : '+'}${Math.abs(n).toFixed(digits)}%`;

export const pctChange = (current: number, before: number): number =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;
