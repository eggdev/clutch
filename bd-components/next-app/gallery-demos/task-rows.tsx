"use client"
import { StartGate } from "./ai-start-gate"
import { TaskRow, TaskRows, TaskSubRow } from "@/components/ui/task-rows"

export default function Demo() {
  return (
    <StartGate>
      <div className="flex w-[440px] flex-col gap-8">
        <TaskRows />
        <TaskRows variant="List" />
        <div className="flex flex-col gap-2">
          <TaskRow title="Scan inbox" index={1} meta="4 threads" status="running" />
          <TaskRow title="Send summary" meta="1 message" status="completed">
            <TaskSubRow title="Wrote the digest" meta="done" />
            <TaskSubRow title="Queued the send" meta="now" />
          </TaskRow>
          <TaskRow title="Archive threads" status="failed" />
          <TaskRow title="Tag follow-ups" index={4} />
        </div>
      </div>
    </StartGate>
  )
}
