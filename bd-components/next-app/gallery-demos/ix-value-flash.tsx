"use client"
import { useEffect, useState } from "react"
import { StartGate } from "./ai-start-gate"
import { ValueFlash } from "@/components/ui/ix-value-flash"

const values = [1284, 1319, 988]
const delays = [1500, 4000]

function Readouts() {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (step >= delays.length) return
    const id = setTimeout(() => setStep(step + 1), delays[step])
    return () => clearTimeout(id)
  }, [step])
  return (
    <div className="flex w-[360px] items-center gap-6">
      <span className="text-sm text-muted-foreground">Visitors</span>
      <ValueFlash value={values[step]!} label="Visitors" hold={1800} format={(v) => v.toLocaleString("en-US")} />
    </div>
  )
}

export default function Demo() {
  return (
    <StartGate>
      <Readouts />
    </StartGate>
  )
}
