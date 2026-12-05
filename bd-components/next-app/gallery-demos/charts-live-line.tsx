"use client"
import { useState } from "react"

import { FIXED_BASE, setClockTicks } from "./live-line-clock"
import {
  ChartTooltip,
  Grid,
  LiveLine,
  LiveLineChart,
  LiveXAxis,
  LiveYAxis,
} from "@/components/ui/charts"

const BASE_SEC = FIXED_BASE / 1000
const wave = (i: number) => 100 + 8 * Math.sin(i * 0.35) + 3 * Math.sin(i * 1.7)

/** One point a second from 40s before the clock's start up to `ticks`; a burst adds a spike to its second. */
const series = (ticks: number, spikes: ReadonlyArray<number>) =>
  Array.from({ length: ticks + 41 }, (_, k) => {
    const i = k - 40
    return { time: BASE_SEC + i, value: wave(i) + (spikes.includes(i) ? 30 : 0) }
  })

export default function Demo() {
  const [ticks, setTicks] = useState(0)
  const [spikes, setSpikes] = useState<number[]>([])
  const [paused, setPaused] = useState(false)
  setClockTicks(ticks)
  const data = series(ticks, spikes)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setTicks(ticks + 1)}
          type="button"
        >
          Tick
        </button>
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => {
            setTicks(ticks + 1)
            setSpikes([...spikes, ticks + 1])
          }}
          type="button"
        >
          Burst
        </button>
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setPaused(!paused)}
          type="button"
        >
          {paused ? "Resume" : "Pause"}
        </button>
      </div>
      <LiveLineChart data={data} lerpSpeed={0.3} paused={paused} value={data.at(-1)?.value ?? 0}>
        <Grid horizontal />
        <LiveLine dataKey="value" formatValue={(v) => v.toFixed(1)} pulse={false} />
        <LiveXAxis />
        <LiveYAxis formatValue={(v) => v.toFixed(0)} />
        <ChartTooltip showDatePill={false} />
      </LiveLineChart>
    </div>
  )
}
