import { TaskRow, TaskRows, TaskSubRow } from "@/components/ui/task-rows"
import { gated } from "../ai-start-gate.ts"

export default gated("TaskRowsDemo", (h) =>
  h.div.class("flex w-[440px] flex-col gap-8").children(
    TaskRows(h, { key: "capsules" }),
    TaskRows(h, { key: "list", variant: "List" }),
    h.div.class("flex flex-col gap-2").children(
      TaskRow(h, { title: "Scan inbox", index: 1, meta: "4 threads", status: "running" }),
      TaskRow(h, {
        title: "Send summary",
        meta: "1 message",
        status: "completed",
        children: [
          TaskSubRow(h, { title: "Wrote the digest", meta: "done" }),
          TaskSubRow(h, { title: "Queued the send", meta: "now" })
        ]
      }),
      TaskRow(h, { title: "Archive threads", status: "failed" }),
      TaskRow(h, { title: "Tag follow-ups", index: 4 })
    )
  )
)
