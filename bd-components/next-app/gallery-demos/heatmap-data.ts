/**
 * Fixed data for the heatmap demos, on both pages. A year of weeks starting on
 * a Sunday, every date in the past so the chart shows every bin. The twin is
 * `next-app/gallery-demos/heatmap-data.ts`; keep the two the same.
 */
export interface DemoBin {
  count: number
  bin: number
  date: Date
}

export interface DemoColumn {
  bin: number
  bins: DemoBin[]
}

const START = new Date(2025, 0, 5)

const countFor = (week: number, day: number, seed: number): number => {
  const v = (week * 31 + day * 17 + seed * 13) % 23
  let count = v < 7 ? 0 : v < 11 ? 1 : v < 14 ? 2 : v < 17 ? 3 : v - 13
  if (day === 0 || day === 6) count = Math.floor(count / 2)
  return count
}

export const heatmapColumns = (weeks: number, seed: number): DemoColumn[] =>
  Array.from({ length: weeks }, (_, week) => ({
    bin: week,
    bins: Array.from({ length: 7 }, (_, day) => ({
      count: countFor(week, day, seed),
      bin: day,
      date: new Date(START.getFullYear(), START.getMonth(), START.getDate() + week * 7 + day)
    }))
  }))
