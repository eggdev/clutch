"use client"
import "./liveline-states-clock"
import { Liveline, type LivelinePoint } from "liveline"
import { useEffect, useState } from "react"

import { FIXED_BASE } from "./liveline-states-clock"

const BASE_SEC = FIXED_BASE / 1000

/** One point a second, the last at the fixed clock. */
const points = (count: number, value: (i: number) => number): LivelinePoint[] =>
  Array.from({ length: count }, (_, k) => ({ time: BASE_SEC - (count - 1 - k), value: value(k) }))

const RISING = points(60, (i) => 100 + 8 * Math.sin(i * 0.35) + 3 * Math.sin(i * 1.7) + i * 0.15)
const FALLING = points(60, (i) => -3 - i * 0.07 + 0.5 * Math.sin(i * 0.5))

function useDarkMode() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const update = () => setDark(root.classList.contains("dark"))
    update()
    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])
  return dark
}

function Cell({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{caption}</span>
      <div className="h-[190px] rounded-md border border-border p-2">{children}</div>
    </div>
  )
}

export default function Demo() {
  const theme = useDarkMode() ? "dark" : "light"
  const [loading, setLoading] = useState(false)
  const [empty, setEmpty] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setLoading(!loading)}
          type="button"
        >
          Toggle loading
        </button>
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setEmpty(!empty)}
          type="button"
        >
          Toggle empty
        </button>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Cell caption="showValue">
          <Liveline
            data={RISING}
            formatValue={(v) => `$${v.toFixed(2)}`}
            showValue
            theme={theme}
            value={RISING.at(-1)!.value}
          />
        </Cell>
        <Cell caption="valueMomentumColor">
          <Liveline
            badge={false}
            color="#8b5cf6"
            data={FALLING}
            formatValue={(v) => `${v.toFixed(1)}%`}
            grid={false}
            showValue
            theme={theme}
            value={FALLING.at(-1)!.value}
            valueMomentumColor
          />
        </Cell>
        <Cell caption="referenceLine">
          <Liveline
            color="#f97316"
            data={RISING}
            fill={false}
            referenceLine={{ value: 104, label: "Target" }}
            theme={theme}
            value={RISING.at(-1)!.value}
          />
        </Cell>
        <Cell caption="loading">
          <Liveline data={[]} loading theme={theme} value={0} />
        </Cell>
        <Cell caption="empty">
          <Liveline data={[]} emptyText="No readings yet" theme={theme} value={0} />
        </Cell>
        <Cell caption="toggled">
          <Liveline
            color="#10b981"
            data={empty ? [] : RISING}
            loading={loading}
            referenceLine={{ value: 100 }}
            theme={theme}
            value={empty ? 0 : RISING.at(-1)!.value}
          />
        </Cell>
      </div>
    </div>
  )
}
