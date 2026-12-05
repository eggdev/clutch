import { TaskList } from "@/components/ui/task-list"
import { gated } from "../ai-start-gate.ts"

export default gated("TaskListDemo", (h) => h.div.class("w-[360px]").children(TaskList(h, { key: "tasks" })))
