"use client"
import { useEffect, useState } from "react"
import { GripVertical } from "lucide-react"
import {
  Kanban,
  KanbanBoard,
  KanbanColumn,
  KanbanColumnContent,
  KanbanColumnHandle,
  KanbanItem,
  KanbanItemHandle,
  KanbanOverlay
} from "@/components/ui/ix-kanban"

type Task = { id: string; title: string; tag: string }

const TITLES: Record<string, string> = { backlog: "Backlog", progress: "In progress", done: "Done" }

const initial: Record<string, Task[]> = {
  backlog: [
    { id: "t1", title: "Research competitors", tag: "Research" },
    { id: "t2", title: "Draft launch brief", tag: "Writing" },
    { id: "t3", title: "Audit onboarding", tag: "UX" }
  ],
  progress: [
    { id: "t4", title: "Design empty states", tag: "Design" },
    { id: "t5", title: "Build import flow", tag: "Build" }
  ],
  done: [
    { id: "t6", title: "Set up analytics", tag: "Data" },
    { id: "t7", title: "Write changelog", tag: "Writing" }
  ]
}

const CARD =
  "rounded-md border border-border bg-card px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"

function Card({ task }: { task: Task }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="font-medium">{task.title}</span>
      <span className="text-xs text-muted-foreground">{task.tag}</span>
    </div>
  )
}

const HANDLE = "rounded p-1 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

function Header({ id, count }: { id: string; count: number }) {
  return (
    <div className="mb-2 flex items-center justify-between px-1">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{TITLES[id]}</span>
        <span className="text-xs tabular-nums text-muted-foreground">{`${count}`}</span>
      </div>
      <KanbanColumnHandle className={HANDLE}>
        <GripVertical className="size-4" />
      </KanbanColumnHandle>
    </div>
  )
}

export default function Demo() {
  const [columns, setColumns] = useState(initial)
  // dnd-kit numbers its aria ids with a counter that differs between the
  // server render and the client, which React reports as a hydration
  // mismatch; draw the board on the client only.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  return (
    <Kanban value={columns} onValueChange={setColumns} getItemValue={(task) => task.id}>
      <KanbanBoard>
        {Object.entries(columns).map(([id, tasks]) => (
          <KanbanColumn key={id} value={id} className="rounded-lg border border-border bg-muted/40 p-2">
            <Header id={id} count={tasks.length} />
            <KanbanColumnContent value={id} className="min-h-12 p-0.5">
              {tasks.map((task) => (
                <KanbanItem key={task.id} value={task.id} render={<KanbanItemHandle className={CARD} />}>
                  <Card task={task} />
                </KanbanItem>
              ))}
            </KanbanColumnContent>
          </KanbanColumn>
        ))}
      </KanbanBoard>
      <KanbanOverlay>
        {({ value, variant }) =>
          variant === "column" ? (
            <KanbanColumn value={String(value)} className="rounded-lg border border-border bg-muted/40 p-2">
              <Header id={String(value)} count={columns[String(value)].length} />
              <KanbanColumnContent value={String(value)} className="min-h-12 p-0.5">
                {columns[String(value)].map((task) => (
                  <KanbanItem key={task.id} value={task.id} render={<KanbanItemHandle className={CARD} />}>
                    <Card task={task} />
                  </KanbanItem>
                ))}
              </KanbanColumnContent>
            </KanbanColumn>
          ) : (
            <KanbanItem value={String(value)} render={<KanbanItemHandle className={CARD} />}>
              <Card task={Object.values(columns).flat().find((task) => task.id === value)!} />
            </KanbanItem>
          )
        }
      </KanbanOverlay>
    </Kanban>
  )
}
