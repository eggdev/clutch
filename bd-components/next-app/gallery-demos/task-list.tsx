"use client"
import { StartGate } from "./ai-start-gate"
import { TaskList } from "@/components/ui/task-list"

export default function Demo() {
  return (
    <StartGate>
      <div className="w-[360px]">
        <TaskList />
      </div>
    </StartGate>
  )
}
