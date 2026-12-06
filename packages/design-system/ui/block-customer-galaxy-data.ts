export const galaxyRng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

export type GalaxyGroupId = 'all' | 'plan' | 'region' | 'health' | 'industry';
const GALAXY_GROUP_IDS: ReadonlyArray<GalaxyGroupId> = [
  'all',
  'plan',
  'region',
  'health',
  'industry',
];
const GALAXY_GROUP_LABELS: Record<GalaxyGroupId, string> = {
  all: 'All',
  plan: 'Plan',
  region: 'Region',
  health: 'Health',
  industry: 'Industry',
};
export const GALAXY_GROUP_OPTIONS = GALAXY_GROUP_IDS.map((id) => ({
  value: id,
  label: GALAXY_GROUP_LABELS[id],
}));

export const GALAXY_PLANS = ['Solo', 'Team', 'Group'] as const;
export const GALAXY_HEALTHS = ['Healthy', 'Steady', 'At risk', 'Leaving'] as const;
export const GALAXY_REGIONS = ['North', 'Wales', 'South', 'Scotland', 'Midlands'] as const;
export const GALAXY_INDUSTRIES = [
  'Family practice',
  'Vets',
  'Dental',
  'Physio',
  'Therapy',
] as const;

type GalaxyPlan = (typeof GALAXY_PLANS)[number];
export type GalaxyHealth = (typeof GALAXY_HEALTHS)[number];
type GalaxyRegion = (typeof GALAXY_REGIONS)[number];
type GalaxyIndustry = (typeof GALAXY_INDUSTRIES)[number];

export const GALAXY_HEALTH_COLORS: Record<GalaxyHealth, string> = {
  Healthy: '#5dd39a',
  Steady: '#6eb6ff',
  'At risk': '#ff8f6b',
  Leaving: '#fb8cc6',
};

const CLUSTER_COLORS = ['#6eb6ff', '#5dd39a', '#ff8f6b', '#a99cff', '#fb8cc6'] as const;

export function galaxyClusterColor(group: GalaxyGroupId, key: string, index: number): string {
  if (group === 'health') {
    if (key === 'Healthy') {
      return GALAXY_HEALTH_COLORS.Healthy;
    }
    if (key === 'Steady') {
      return GALAXY_HEALTH_COLORS.Steady;
    }
    if (key === 'At risk') {
      return GALAXY_HEALTH_COLORS['At risk'];
    }
    return GALAXY_HEALTH_COLORS.Leaving;
  }
  return CLUSTER_COLORS[index % CLUSTER_COLORS.length] ?? '#6eb6ff';
}

export function resolveGalaxyGroup(id: string): GalaxyGroupId {
  if (id === 'all' || id === 'plan' || id === 'region' || id === 'health' || id === 'industry') {
    return id;
  }
  return 'plan';
}

export type GalaxyAccount = {
  readonly id: number;
  readonly name: string;
  readonly plan: GalaxyPlan;
  readonly region: GalaxyRegion;
  readonly health: GalaxyHealth;
  readonly industry: GalaxyIndustry;
  readonly revenue: number;
};

const FIRST = [
  'Pine Court',
  'Elm Row',
  'Mill Lane',
  'Harbour',
  'Castle',
  'Orchard',
  'Riverside',
  'Northgate',
  'Quay',
  'Beacon',
  'Lantern',
  'Willow',
  'Maple',
  'Cedar',
  'Birch',
  'Ashfield',
  'Brook',
  'Hollin',
  'Foxglove',
  'Heron',
  'Kestrel',
  'Linden',
  'Meadow',
  'Oakhill',
  'Primrose',
  'Rowan',
  'Sycamore',
  'Thistle',
  'Wren',
  'Yarrow',
  'Larkfield',
  'Bramble',
  'Copper',
  'Dovecote',
  'Eastgate',
  'Fernhill',
];
const SECOND = [
  'Street',
  'Park',
  'Court',
  'Green',
  'Hill',
  'Gate',
  'Cross',
  'Vale',
  'Row',
  'Close',
  'Mews',
  'Fields',
];
const SUFFIX: Record<GalaxyIndustry, string> = {
  'Family practice': 'Family Practice',
  Vets: 'Vets',
  Dental: 'Dental',
  Physio: 'Physio',
  Therapy: 'Therapy',
};

const shuffled = <T>(items: ReadonlyArray<T>, rand: () => number): Array<T> => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return out;
};

const spread = <K extends string>(
  entries: ReadonlyArray<readonly [K, number]>,
  rand: () => number,
): Array<K> =>
  shuffled(
    entries.flatMap(([key, count]) => Array.from({ length: count }, () => key)),
    rand,
  );

const PLAN_COUNTS: ReadonlyArray<readonly [GalaxyPlan, number]> = [
  ['Solo', 994],
  ['Team', 573],
  ['Group', 233],
];
const HEALTH_COUNTS: ReadonlyArray<readonly [GalaxyHealth, number]> = [
  ['Healthy', 936],
  ['Steady', 521],
  ['At risk', 234],
  ['Leaving', 109],
];
const REGION_COUNTS: ReadonlyArray<readonly [GalaxyRegion, number]> = [
  ['North', 372],
  ['Wales', 368],
  ['South', 365],
  ['Scotland', 350],
  ['Midlands', 345],
];
const INDUSTRY_COUNTS: ReadonlyArray<readonly [GalaxyIndustry, number]> = [
  ['Family practice', 375],
  ['Vets', 369],
  ['Dental', 368],
  ['Physio', 361],
  ['Therapy', 327],
];

const PLAN_REVENUE: Record<GalaxyPlan, number> = { Solo: 68_289, Team: 144_845, Group: 200_740 };
const PLAN_FLOOR: Record<GalaxyPlan, number> = { Solo: 12, Team: 90, Group: 260 };

export const GALAXY_N = 1800;

export const galaxyAccounts: ReadonlyArray<GalaxyAccount> = (() => {
  const next = galaxyRng(20_261_111);
  const plans = spread(PLAN_COUNTS, next);
  const healths = spread(HEALTH_COUNTS, next);
  const regions = spread(REGION_COUNTS, next);
  const industries = spread(INDUSTRY_COUNTS, next);
  const combos = FIRST.flatMap((a) => SECOND.map((b) => `${a} ${b}`));
  const pools: Record<GalaxyIndustry, Array<string>> = {
    'Family practice': shuffled(combos, next),
    Vets: shuffled(combos, next),
    Dental: shuffled(combos, next),
    Physio: shuffled(combos, next),
    Therapy: shuffled(combos, next),
  };

  const weights = Array.from({ length: GALAXY_N }, () =>
    Math.exp((next() + next() + next() - 1.5) * 1.1),
  );
  const byPlan: Record<GalaxyPlan, Array<number>> = { Solo: [], Team: [], Group: [] };
  for (const [i, p] of plans.entries()) {
    byPlan[p].push(i);
  }

  const revenue = Array.from({ length: GALAXY_N }, () => 0);
  for (const plan of GALAXY_PLANS) {
    const ids = byPlan[plan];
    const total = PLAN_REVENUE[plan];
    const floor = PLAN_FLOOR[plan];
    const sum = ids.reduce((acc, i) => acc + (weights[i] ?? 0), 0);
    const spare = total - floor * ids.length;
    for (const i of ids) {
      revenue[i] = floor + Math.floor(((weights[i] ?? 0) / sum) * spare);
    }
    let left = total - ids.reduce((acc, i) => acc + (revenue[i] ?? 0), 0);
    for (let k = 0; left > 0; k = (k + 1) % ids.length, left--) {
      const id = ids[k];
      if (id !== undefined) {
        revenue[id] = (revenue[id] ?? 0) + 1;
      }
    }
  }

  return Array.from({ length: GALAXY_N }, (_, i) => {
    const industry = industries[i] ?? 'Family practice';
    const name = pools[industry].pop() ?? 'Clinic';
    return {
      id: i,
      name: `${name} ${SUFFIX[industry]}`,
      plan: plans[i] ?? 'Solo',
      region: regions[i] ?? 'North',
      health: healths[i] ?? 'Healthy',
      industry,
      revenue: revenue[i] ?? 0,
    };
  });
})();

export const galaxyTotalRevenue = galaxyAccounts.reduce((acc, c) => acc + c.revenue, 0);

const intFormat = new Intl.NumberFormat('en-US');
export const fmtInt = (n: number) => intFormat.format(n);
export const galaxyUsd = (n: number) => `$${fmtInt(n)}`;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
