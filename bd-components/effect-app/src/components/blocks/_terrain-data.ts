// Sample data for the activity terrain: a week of hourly counts for three
// figures. Each day's total and busiest hour are fixed (they are the numbers the
// block states); the hours in between are generated from a daily shape and a
// seeded wobble, then rounded so the day adds up exactly. No imports, so a
// script can load this file on its own.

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

export type FigureId = "bookings" | "checkins" | "messages"

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

/** The clinics are open Monday to Friday 06:00 to 20:59, Saturday to 19:59 and Sunday 07:00 to 19:59. */
export const OPEN: ReadonlyArray<readonly [number, number]> = [
  [6, 20],
  [6, 20],
  [6, 20],
  [6, 20],
  [6, 20],
  [6, 19],
  [7, 19]
]

export const isOpen = (day: number, hour: number) => hour >= OPEN[day]![0] && hour <= OPEN[day]![1]

export interface Busiest {
  readonly hour: number
  readonly value: number
}

export interface Figure {
  readonly id: FigureId
  readonly label: string
  /** `bookings`, `check-ins`: plural, as the block says it. */
  readonly noun: string
  /** Counts by day (Monday first) and hour (0 to 23); closed hours are 0. */
  readonly grid: ReadonlyArray<ReadonlyArray<number>>
  readonly dayTotals: ReadonlyArray<number>
  readonly busiest: ReadonlyArray<Busiest>
  readonly total: number
  /** Change on the week before, in percent. */
  readonly delta: number
  /** The hour of the day with the most activity across the week. */
  readonly peakHour: number
  readonly busiestDay: number
  readonly max: number
}

interface Spec {
  readonly label: string
  readonly noun: string
  readonly seed: number
  readonly dayTotals: ReadonlyArray<number>
  readonly busiest: ReadonlyArray<Busiest>
  readonly delta: number
  /** Relative weight of each hour 06 to 20. */
  readonly shape: ReadonlyArray<number>
}

const SPECS: Record<FigureId, Spec> = {
  bookings: {
    label: "Bookings",
    noun: "bookings",
    seed: 11,
    dayTotals: [592, 508, 469, 493, 461, 228, 45],
    busiest: [
      { hour: 9, value: 78 },
      { hour: 9, value: 62 },
      { hour: 9, value: 53 },
      { hour: 15, value: 58 },
      { hour: 9, value: 56 },
      { hour: 10, value: 47 },
      { hour: 10, value: 5 }
    ],
    delta: 7.5,
    shape: [0.12, 0.38, 0.72, 1, 0.82, 0.7, 0.5, 0.52, 0.62, 0.66, 0.56, 0.44, 0.3, 0.18, 0.1]
  },
  checkins: {
    label: "Check-ins",
    noun: "check-ins",
    seed: 23,
    dayTotals: [418, 393, 366, 378, 309, 177, 36],
    busiest: [
      { hour: 9, value: 52 },
      { hour: 9, value: 52 },
      { hour: 10, value: 44 },
      { hour: 10, value: 45 },
      { hour: 11, value: 34 },
      { hour: 9, value: 36 },
      { hour: 9, value: 5 }
    ],
    delta: 3.1,
    shape: [0.1, 0.32, 0.7, 1, 0.94, 0.84, 0.6, 0.54, 0.5, 0.44, 0.38, 0.28, 0.16, 0.08, 0.04]
  },
  messages: {
    label: "Messages",
    noun: "messages",
    seed: 37,
    dayTotals: [409, 359, 343, 359, 308, 142, 31],
    busiest: [
      { hour: 20, value: 38 },
      { hour: 20, value: 33 },
      { hour: 19, value: 35 },
      { hour: 9, value: 32 },
      { hour: 19, value: 27 },
      { hour: 19, value: 12 },
      { hour: 9, value: 3 }
    ],
    delta: -5.7,
    shape: [0.1, 0.2, 0.34, 0.55, 0.5, 0.45, 0.44, 0.42, 0.45, 0.5, 0.56, 0.62, 0.72, 0.78, 1.2]
  }
}

/** One day: `total` counts over the open hours with `peak` at `peakHour` and no hour above it. */
const buildDay = (spec: Spec, day: number, next: () => number): number[] => {
  const [first, last] = OPEN[day]!
  const { hour: peakHour, value: peak } = spec.busiest[day]!
  const total = spec.dayTotals[day]!
  const hours: number[] = []
  for (let h = first; h <= last; h++) hours.push(h)
  const rest = total - peak
  const slots = hours.map((h, i) => ({ h, i })).filter((s) => s.h !== peakHour)
  const weights = slots.map((s) => spec.shape[s.h - 6]! * (0.78 + 0.44 * next()))
  // The other hours stay under the peak: scale the weights so the day adds up,
  // flattening whatever would reach the cap.
  const cap = Math.min(peak, Math.max(Math.ceil(rest / slots.length), Math.min(peak - 1, Math.round(peak * 0.93)), 1))
  const fill = (scale: number) => weights.reduce((a, w) => a + Math.min(cap, scale * w), 0)
  let lo = 0
  let hi = 1e6
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (fill(mid) < rest) lo = mid
    else hi = mid
  }
  const raw = weights.map((w) => Math.min(cap, hi * w))
  const counts = raw.map(Math.floor)
  let left = rest - counts.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0])
  for (let guard = 0; left > 0 && guard < 1000; guard++) {
    const at = order[guard % order.length]![1]
    if (counts[at]! < cap) {
      counts[at]!++
      left--
    }
  }
  const out = Array.from({ length: 24 }, () => 0)
  slots.forEach((s, k) => {
    out[s.h] = counts[k]!
  })
  out[peakHour] = peak
  return out
}

const build = (id: FigureId): Figure => {
  const spec = SPECS[id]
  const next = rng(spec.seed)
  const grid = DAYS.map((_, d) => buildDay(spec, d, next))
  const byHour = Array.from({ length: 24 }, (_, h) => grid.reduce((a, row) => a + row[h]!, 0))
  const peakHour = byHour.indexOf(Math.max(...byHour))
  const total = spec.dayTotals.reduce((a, b) => a + b, 0)
  return {
    id,
    label: spec.label,
    noun: spec.noun,
    grid,
    dayTotals: spec.dayTotals,
    busiest: spec.busiest,
    total,
    delta: spec.delta,
    peakHour,
    busiestDay: spec.dayTotals.indexOf(Math.max(...spec.dayTotals)),
    max: Math.max(...grid.flat())
  }
}

export const figures: Record<FigureId, Figure> = {
  bookings: build("bookings"),
  checkins: build("checkins"),
  messages: build("messages")
}

export const figureIds: ReadonlyArray<FigureId> = ["bookings", "checkins", "messages"]

export const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`
