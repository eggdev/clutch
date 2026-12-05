"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Bar,
  BarChart,
  BarDepthBack,
  BarDepthFront,
  BarDepthProvider,
  BarPulse,
  BarXAxis,
  Grid,
} from "@/components/ui/charts"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const data = [180, 240, 120, 320, 410, 90, 280, 360].map((value, i) => ({ name: months[i]!, value }))

export default function Demo() {
  const [running, setRunning] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <Button className="w-fit" onClick={() => setRunning((r) => !r)} size="sm" variant="outline">
        {running ? "Pause pulse" : "Run pulse"}
      </Button>
      <BarDepthProvider minBarHeight={6}>
        <BarChart data={data}>
          <Grid horizontal />
          <BarDepthBack dataKey="value" />
          <Bar dataKey="value" minBarHeight={6} perspective />
          <BarDepthFront dataKey="value" />
          <BarPulse activeIndex={4} dataKey="value" pulsePaused={!running} />
          <BarXAxis />
        </BarChart>
      </BarDepthProvider>
    </div>
  )
}
