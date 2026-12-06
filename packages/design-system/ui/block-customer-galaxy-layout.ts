import {
  GALAXY_HEALTHS,
  GALAXY_INDUSTRIES,
  GALAXY_N,
  GALAXY_PLANS,
  GALAXY_REGIONS,
  galaxyAccounts,
  galaxyRng,
} from '@repo/design-system/ui/block-customer-galaxy-data';
import type {
  GalaxyAccount,
  GalaxyGroupId,
} from '@repo/design-system/ui/block-customer-galaxy-data';

type GalaxyCluster = {
  readonly key: string;
  readonly label: string;
  readonly count: number;
  readonly revenue: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly members: ReadonlyArray<number>;
};

export type GalaxyLayout = {
  readonly group: GalaxyGroupId;
  readonly clusters: ReadonlyArray<GalaxyCluster>;
  readonly of: Uint8Array;
  readonly pos: Float32Array;
  readonly bound: number;
};

const GROUP_KEYS: Record<GalaxyGroupId, ReadonlyArray<string>> = {
  all: ['All'],
  plan: GALAXY_PLANS,
  region: GALAXY_REGIONS,
  health: GALAXY_HEALTHS,
  industry: GALAXY_INDUSTRIES,
};

const keyOf = (a: GalaxyAccount, group: GalaxyGroupId): string =>
  group === 'all' ? 'All' : a[group];

const AREA = 0.056;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const repelPair = (
  cx: Array<number>,
  cy: Array<number>,
  radii: ReadonlyArray<number>,
  i: number,
  j: number,
  gap: number,
) => {
  const dx = (cx[j] ?? 0) - (cx[i] ?? 0);
  const dy = (cy[j] ?? 0) - (cy[i] ?? 0);
  const d = Math.hypot(dx, dy) || 1e-3;
  const want = (radii[i] ?? 0) + (radii[j] ?? 0) + gap;
  if (d < want) {
    const push = (want - d) / 2;
    cx[i] = (cx[i] ?? 0) - (dx / d) * push;
    cy[i] = (cy[i] ?? 0) - (dy / d) * push;
    cx[j] = (cx[j] ?? 0) + (dx / d) * push;
    cy[j] = (cy[j] ?? 0) + (dy / d) * push;
  }
};

const relaxClusterCenters = (
  cx: Array<number>,
  cy: Array<number>,
  radii: ReadonlyArray<number>,
  count: number,
) => {
  const gap = 0.95;
  for (let step = 0; step < 400; step++) {
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        repelPair(cx, cy, radii, i, j, gap);
      }
    }
    for (let i = 0; i < count; i++) {
      cx[i] = (cx[i] ?? 0) * 0.995;
      cy[i] = (cy[i] ?? 0) * 0.995;
    }
  }
  const mx = cx.reduce((a, b) => a + b, 0) / count;
  const my = cy.reduce((a, b) => a + b, 0) / count;
  for (let i = 0; i < count; i++) {
    cx[i] = (cx[i] ?? 0) - mx;
    cy[i] = (cy[i] ?? 0) - my;
  }
};

const buildLayout = (group: GalaxyGroupId): GalaxyLayout => {
  const keys = GROUP_KEYS[group];
  const rawMembers: Array<Array<number>> = keys.map(() => []);
  const of = new Uint8Array(GALAXY_N);
  for (const a of galaxyAccounts) {
    const k = keys.indexOf(keyOf(a, group));
    rawMembers[k]?.push(a.id);
    of[a.id] = k;
  }
  const members = rawMembers.map((m) =>
    m.toSorted((p, q) => (galaxyAccounts[q]?.revenue ?? 0) - (galaxyAccounts[p]?.revenue ?? 0)),
  );
  const order = keys
    .map((_, i) => i)
    .toSorted((p, q) =>
      group === 'all' ? 0 : (members[q]?.length ?? 0) - (members[p]?.length ?? 0),
    );
  const radii = keys.map((_, i) => AREA * Math.sqrt(members[i]?.length ?? 0));
  const cx = keys.map(() => 0);
  const cy = keys.map(() => 0);

  if (keys.length > 1) {
    const ring = radii.reduce((a, b) => a + b, 0) / (keys.length > 3 ? 1.6 : 1.2);
    for (const [slot, k] of order.entries()) {
      const angle =
        Math.PI / 2 - (slot * 2 * Math.PI) / keys.length + (keys.length === 4 ? Math.PI / 4 : 0);
      cx[k] = Math.cos(angle) * ring;
      cy[k] = Math.sin(angle) * ring;
    }
    relaxClusterCenters(cx, cy, radii, keys.length);
  }

  const pos = new Float32Array(GALAXY_N * 3);
  const rand = galaxyRng(77 + keys.length);
  const clusters: Array<GalaxyCluster> = keys.map((key, k) => {
    const m = members[k] ?? [];
    const R = radii[k] ?? 0;
    for (const [rank, id] of m.entries()) {
      const r = R * Math.sqrt((rank + 0.5) / m.length);
      const theta = rank * GOLDEN;
      const depth = 0.5 * R * Math.sqrt(Math.max(0, 1 - (r / R) ** 2));
      pos[id * 3] = (cx[k] ?? 0) + r * Math.cos(theta);
      pos[id * 3 + 1] = (cy[k] ?? 0) + r * Math.sin(theta);
      pos[id * 3 + 2] = depth * (rand() * 2 - 1);
    }
    return {
      key,
      label: key,
      count: m.length,
      revenue: m.reduce((acc, id) => acc + (galaxyAccounts[id]?.revenue ?? 0), 0),
      x: cx[k] ?? 0,
      y: cy[k] ?? 0,
      radius: R,
      members: m,
    };
  });
  const bound = Math.max(...clusters.map((c) => Math.hypot(c.x, c.y) + c.radius));
  return { group, clusters, of, pos, bound };
};

const layoutCache = new Map<GalaxyGroupId, GalaxyLayout>();
export function galaxyLayoutOf(group: GalaxyGroupId): GalaxyLayout {
  let layout = layoutCache.get(group);
  if (layout === undefined) {
    layout = buildLayout(group);
    layoutCache.set(group, layout);
  }
  return layout;
}
