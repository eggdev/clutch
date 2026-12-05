"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { ThinkingStep, ThinkingStepSources, ThinkingSteps, type StepStatus } from "@/components/ui/thinking-steps"

const status = (i: number, current: number): StepStatus => (i < current ? "complete" : i === current ? "active" : "pending")

export default function Demo() {
  const [current, setCurrent] = useState(1)
  return (
    <div className="flex w-[360px] flex-col gap-6">
      <ThinkingSteps>
        <ThinkingStep status={status(0, current)} title="Reading project spec" description="Found 12 files in 3 folders" />
        <ThinkingStep
          status={status(1, current)}
          title="Generating component"
          description={
            <>
              Drafting the layout from the spec
              <ThinkingStepSources>
                <span>spec.md</span>
                <span>tokens.css</span>
                <span>button.tsx</span>
              </ThinkingStepSources>
            </>
          }
        />
        <ThinkingStep status={status(2, current)} title="Saving result" description="Writing to the project" showConnector={false} />
      </ThinkingSteps>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setCurrent(Math.min(3, current + 1))}>
          Advance
        </Button>
        <Button variant="outline" size="sm" onClick={() => setCurrent(0)}>
          Reset
        </Button>
      </div>
    </div>
  )
}
