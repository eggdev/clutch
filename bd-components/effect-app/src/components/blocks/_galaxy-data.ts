// Sample data for the customer galaxy: 1,800 made-up clinic accounts, each with a
// plan, region, health, industry and monthly revenue, and the cluster layouts for
// each way of grouping them. No imports, so a script can load this file on its own.

const rng = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type GroupId = "all" | "plan" | "region" | "health" | "industry"
export const GROUP_IDS: ReadonlyArray<GroupId> = ["all", "plan", "region", "health", "industry"]
export const GROUP_LABELS: Record<GroupId, string> = { all: "All", plan: "Plan", region: "Region", health: "Health", industry: "Industry" }

export const PLANS = ["Solo", "Team", "Group"] as const
export const HEALTHS = ["Healthy", "Steady", "At risk", "Leaving"] as const
export const REGIONS = ["North", "Wales", "South", "Scotland", "Midlands"] as const
export const INDUSTRIES = ["Family practice", "Vets", "Dental", "Physio", "Therapy"] as const

const COUNTS = {
  plan: { Solo: 994, Team: 573, Group: 233 },
  health: { Healthy: 936, Steady: 521, "At risk": 234, Leaving: 109 },
  region: { North: 372, Wales: 368, South: 365, Scotland: 350, Midlands: 345 },
  industry: { "Family practice": 375, Vets: 369, Dental: 368, Physio: 361, Therapy: 327 }
} as const

/** What each plan pays in all, in dollars a month. */
const PLAN_REVENUE = { Solo: 68289, Team: 144845, Group: 200740 } as const
const PLAN_FLOOR = { Solo: 12, Team: 90, Group: 260 } as const

export interface Account {
  readonly id: number
  readonly name: string
  readonly plan: (typeof PLANS)[number]
  readonly region: (typeof REGIONS)[number]
  readonly health: (typeof HEALTHS)[number]
  readonly industry: (typeof INDUSTRIES)[number]
  readonly revenue: number
}

const FIRST = [
  "Pine Court", "Elm Row", "Mill Lane", "Harbour", "Castle", "Orchard", "Riverside", "Northgate", "Quay", "Beacon", "Lantern", "Willow",
  "Maple", "Cedar", "Birch", "Ashfield", "Brook", "Hollin", "Foxglove", "Heron", "Kestrel", "Linden", "Meadow", "Oakhill", "Primrose",
  "Rowan", "Sycamore", "Thistle", "Wren", "Yarrow", "Larkfield", "Bramble", "Copper", "Dovecote", "Eastgate", "Fernhill"
]
const SECOND = ["Street", "Park", "Court", "Green", "Hill", "Gate", "Cross", "Vale", "Row", "Close", "Mews", "Fields"]
const SUFFIX: Record<(typeof INDUSTRIES)[number], string> = {
  "Family practice": "Family Practice",
  Vets: "Vets",
  Dental: "Dental",
  Physio: "Physio",
  Therapy: "Therapy"
}

const shuffled = <T>(items: ReadonlyArray<T>, next: () => number): T[] => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const spread = <K extends string>(counts: Record<K, number>, next: () => number): K[] =>
  shuffled(
    (Object.keys(counts) as K[]).flatMap((key) => Array.from({ length: counts[key] }, () => key)),
    next
  )

export const N = 1800

export const accounts: ReadonlyArray<Account> = (() => {
  const next = rng(20261111)
  const plans = spread(COUNTS.plan, next)
  const healths = spread(COUNTS.health, next)
  const regions = spread(COUNTS.region, next)
  const industries = spread(COUNTS.industry, next)
  // Each industry draws its names from its own shuffled list, so no name repeats.
  const combos = FIRST.flatMap((a) => SECOND.map((b) => `${a} ${b}`))
  const pools = Object.fromEntries(INDUSTRIES.map((industry) => [industry, shuffled(combos, next)])) as Record<string, string[]>
  // Revenue: a heavy-tailed weight, scaled so each plan adds up exactly.
  const weights = Array.from({ length: N }, () => Math.exp((next() + next() + next() - 1.5) * 1.1))
  const byPlan: Record<string, number[]> = { Solo: [], Team: [], Group: [] }
  plans.forEach((p, i) => byPlan[p]!.push(i))
  const revenue = Array.from({ length: N }, () => 0)
  for (const plan of PLANS) {
    const ids = byPlan[plan]!
    const total = PLAN_REVENUE[plan]
    const floor = PLAN_FLOOR[plan]
    const sum = ids.reduce((a, i) => a + weights[i]!, 0)
    const spare = total - floor * ids.length
    for (const i of ids) revenue[i] = floor + Math.floor((weights[i]! / sum) * spare)
    let left = total - ids.reduce((a, i) => a + revenue[i]!, 0)
    for (let k = 0; left > 0; k = (k + 1) % ids.length, left--) revenue[ids[k]!]!++
  }
  return Array.from({ length: N }, (_, i) => {
    const industry = industries[i]!
    return { id: i, name: `${pools[industry]!.pop()!} ${SUFFIX[industry]}`, plan: plans[i]!, region: regions[i]!, health: healths[i]!, industry, revenue: revenue[i]! }
  })
})()

export const totalRevenue = accounts.reduce((a, c) => a + c.revenue, 0)

// -----------------------------------------------------------------------------
// Clusters
// -----------------------------------------------------------------------------

export interface Cluster {
  readonly key: string
  readonly label: string
  readonly count: number
  readonly revenue: number
  /** Center and radius in world units. */
  readonly x: number
  readonly y: number
  readonly radius: number
  /** Account ids, largest revenue first. */
  readonly members: ReadonlyArray<number>
}

export interface Layout {
  readonly group: GroupId
  readonly clusters: ReadonlyArray<Cluster>
  /** Cluster index of every account. */
  readonly of: Uint8Array
  /** World position of every account: x, y, z. */
  readonly pos: Float32Array
  /** How far the layout reaches from the origin, to fit it on screen. */
  readonly bound: number
}

const keysOf = (group: GroupId): ReadonlyArray<string> =>
  group === "all" ? ["All"] : group === "plan" ? PLANS : group === "region" ? REGIONS : group === "health" ? HEALTHS : INDUSTRIES

const keyOf = (a: Account, group: GroupId): string => (group === "all" ? "All" : a[group])

const AREA = 0.056
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

const build = (group: GroupId): Layout => {
  const keys = keysOf(group)
  const members = keys.map(() => [] as number[])
  const of = new Uint8Array(N)
  accounts.forEach((a) => {
    const k = keys.indexOf(keyOf(a, group))
    members[k]!.push(a.id)
    of[a.id] = k
  })
  members.forEach((m) => m.sort((p, q) => accounts[q]!.revenue - accounts[p]!.revenue))
  // The largest cluster first, so the plan view reads Solo, Team, Group.
  const order = keys.map((_, i) => i).sort((p, q) => (group === "all" ? 0 : members[q]!.length - members[p]!.length))
  const radii = keys.map((_, i) => AREA * Math.sqrt(members[i]!.length))
  const cx = keys.map(() => 0)
  const cy = keys.map(() => 0)
  if (keys.length > 1) {
    const ring = radii.reduce((a, b) => a + b, 0) / (keys.length > 3 ? 1.6 : 1.2)
    order.forEach((k, slot) => {
      const angle = Math.PI / 2 - (slot * 2 * Math.PI) / keys.length + (keys.length === 4 ? Math.PI / 4 : 0)
      cx[k] = Math.cos(angle) * ring
      cy[k] = Math.sin(angle) * ring
    })
    const gap = 0.95
    for (let step = 0; step < 400; step++) {
      for (let i = 0; i < keys.length; i++) {
        for (let j = i + 1; j < keys.length; j++) {
          const dx = cx[j]! - cx[i]!
          const dy = cy[j]! - cy[i]!
          const d = Math.hypot(dx, dy) || 1e-3
          const want = radii[i]! + radii[j]! + gap
          if (d < want) {
            const push = (want - d) / 2
            cx[i]! -= (dx / d) * push
            cy[i]! -= (dy / d) * push
            cx[j]! += (dx / d) * push
            cy[j]! += (dy / d) * push
          }
        }
      }
      for (let i = 0; i < keys.length; i++) {
        cx[i]! *= 0.995
        cy[i]! *= 0.995
      }
    }
    // Center the group of clusters on the origin.
    const mx = cx.reduce((a, b) => a + b, 0) / keys.length
    const my = cy.reduce((a, b) => a + b, 0) / keys.length
    for (let i = 0; i < keys.length; i++) {
      cx[i]! -= mx
      cy[i]! -= my
    }
  }
  const pos = new Float32Array(N * 3)
  const next = rng(77 + keys.length)
  const clusters: Cluster[] = keys.map((key, k) => {
    const m = members[k]!
    const R = radii[k]!
    m.forEach((id, rank) => {
      const r = R * Math.sqrt((rank + 0.5) / m.length)
      const theta = rank * GOLDEN
      const depth = 0.5 * R * Math.sqrt(Math.max(0, 1 - (r / R) ** 2))
      pos[id * 3] = cx[k]! + r * Math.cos(theta)
      pos[id * 3 + 1] = cy[k]! + r * Math.sin(theta)
      pos[id * 3 + 2] = depth * (next() * 2 - 1)
    })
    return {
      key,
      label: key,
      count: m.length,
      revenue: m.reduce((a, id) => a + accounts[id]!.revenue, 0),
      x: cx[k]!,
      y: cy[k]!,
      radius: R,
      members: m
    }
  })
  const bound = Math.max(...clusters.map((c) => Math.hypot(c.x, c.y) + c.radius))
  return { group, clusters, of, pos, bound }
}

const cache = new Map<GroupId, Layout>()
export const layoutOf = (group: GroupId): Layout => {
  let l = cache.get(group)
  if (l === undefined) {
    l = build(group)
    cache.set(group, l)
  }
  return l
}
