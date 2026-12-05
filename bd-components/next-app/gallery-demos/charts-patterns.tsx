"use client"

import {
  Area,
  AreaChart,
  Grid,
  PatternArea,
  PatternCircles,
  PatternHexagons,
  PatternLines,
  PatternWaves,
  XAxis,
} from "@/components/ui/charts"
import { PatternPath } from "@/components/ui/charts/patterns"

const data = Array.from({ length: 16 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(500 + Math.sin(i * 0.7) * 160 + i * 12),
}))

const stroke = "var(--chart-line-primary, var(--chart-1))"

function Swatch({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg className="rounded-md border border-border" height="100" width="160">
        {children}
        <rect fill={`url(#${id})`} height="100" width="160" x="0" y="0" />
      </svg>
      <span className="text-xs">{label}</span>
    </div>
  )
}

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-4">
        <Swatch id="p-lines" label="Lines">
          <PatternLines height={8} id="p-lines" orientation={["diagonal"]} stroke={stroke} strokeWidth={1} width={8} />
        </Swatch>
        <Swatch id="p-circles" label="Circles">
          <PatternCircles fill={stroke} height={10} id="p-circles" radius={2} width={10} />
        </Swatch>
        <Swatch id="p-waves" label="Waves">
          <PatternWaves height={12} id="p-waves" stroke={stroke} strokeWidth={1} width={12} />
        </Swatch>
        <Swatch id="p-hex" label="Hexagons">
          <PatternHexagons height={10} id="p-hex" size={3} stroke={stroke} strokeWidth={1} />
        </Swatch>
        <Swatch id="p-path" label="Path">
          <PatternPath height={10} id="p-path" path="M 0 0 L 10 10 M 10 0 L 0 10" stroke={stroke} strokeWidth={1} width={10} />
        </Swatch>
      </div>
      <AreaChart data={data}>
        <PatternLines height={8} id="area-lines" orientation={["diagonal"]} stroke={stroke} strokeWidth={1} width={8} />
        <Grid horizontal />
        <PatternArea dataKey="value" fill="url(#area-lines)" />
        <Area dataKey="value" fillOpacity={0} />
        <XAxis />
      </AreaChart>
    </div>
  )
}
