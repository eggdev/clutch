"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { TaskSteps } from "@/components/ui/ix-task-steps"

const steps = [
  { id: "fetch", label: "Fetch the repository", meta: "1.2s" },
  { id: "install", label: "Install dependencies", meta: "8.4s" },
  { id: "build", label: "Build the project", meta: "21s" },
  { id: "test", label: "Run the test suite" },
  { id: "deploy", label: "Deploy to preview" },
]

export default function Demo() {
  const [current, setCurrent] = useState(1)
  const [failed, setFailed] = useState(false)
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <TaskSteps steps={steps} current={current} failed={failed} />
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setCurrent(Math.min(steps.length, current + 1))
            setFailed(false)
          }}
        >
          Advance
        </Button>
        <Button variant="outline" size="sm" onClick={() => setFailed(true)}>Fail</Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setCurrent(0)
            setFailed(false)
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  )
}
