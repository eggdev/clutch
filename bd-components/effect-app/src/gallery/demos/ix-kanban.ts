import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Kanban } from "@/components/ui/ix-kanban"
import { GripVertical, Icon } from "@/lib/icons"

const Task = Schema.Struct({ id: Schema.String, title: Schema.String, tag: Schema.String })
type Task = typeof Task.Type
const Column = Schema.Struct({ id: Schema.String, tasks: Schema.Array(Task) })
type Column = typeof Column.Type

const TITLES: Record<string, string> = { backlog: "Backlog", progress: "In progress", done: "Done" }

const initial: ReadonlyArray<Column> = [
  {
    id: "backlog",
    tasks: [
      { id: "t1", title: "Research competitors", tag: "Research" },
      { id: "t2", title: "Draft launch brief", tag: "Writing" },
      { id: "t3", title: "Audit onboarding", tag: "UX" }
    ]
  },
  {
    id: "progress",
    tasks: [
      { id: "t4", title: "Design empty states", tag: "Design" },
      { id: "t5", title: "Build import flow", tag: "Build" }
    ]
  },
  {
    id: "done",
    tasks: [
      { id: "t6", title: "Set up analytics", tag: "Data" },
      { id: "t7", title: "Write changelog", tag: "Writing" }
    ]
  }
]

const Message = UiSchema.TaggedEnum({ Changed: { columns: Schema.Array(Column) } })

const HANDLE = "rounded p-1 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
const CARD =
  "rounded-md border border-border bg-card px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"

const Demo = Html.component({
  name: "IxKanbanDemo",
  model: Schema.Struct({ columns: Schema.Array(Column) }),
  message: Message
}).make({
  init: () => ({ columns: initial }),
  update: { Changed: ($, { columns }) => $.evolve({ columns }) },
  view: (h, model) => {
    const columns = model.columns
    const lookup = (id: string) => columns.find((column) => column.id === id)
    const value: Record<string, Array<Task>> = {}
    for (const column of columns) value[column.id] = [...column.tasks]
    const card = (task: Task) =>
      h.div.class("flex items-start justify-between gap-2").children(
        h.span.class("font-medium").children(task.title),
        h.span.class("text-xs text-muted-foreground").children(task.tag)
      )
    return Kanban(h, {
      value,
      onValueChange: (next) =>
        Message.Changed({ columns: Object.entries(next).map(([id, tasks]) => ({ id, tasks })) }),
      getItemValue: (task) => task.id,
      view: (k) => {
        const header = (
          id: string,
          count: number,
          handle: (className: string) => { children: (...c: Array<any>) => any }
        ) =>
          h.div.class("mb-2 flex items-center justify-between px-1").children(
            h.div.class("flex items-center gap-2").children(
              h.span.class("text-sm font-medium").children(TITLES[id] ?? id),
              h.span.class("text-xs tabular-nums text-muted-foreground").children(`${count}`)
            ),
            handle(HANDLE).children(Icon(h, GripVertical, { className: "size-4" }))
          )
        return k.root().children(
          k.board().children(
            columns.map((column) =>
              k.column({ value: column.id, className: "rounded-lg border border-border bg-muted/40 p-2" }).key(column.id).children(
                header(column.id, column.tasks.length, (className) => k.columnHandle({ value: column.id, className })),
                k.columnContent({ value: column.id, className: "min-h-12 p-0.5" }).children(
                  column.tasks.map((task) =>
                    k.item({ value: task.id, handle: true, className: CARD }).key(task.id).children(card(task))
                  )
                )
              )
            )
          ),
          k.overlay(({ value: id, variant, parts }) =>
            variant === "column"
              ? parts.column({ value: id, className: "rounded-lg border border-border bg-muted/40 p-2" }).children(
                header(id, lookup(id)?.tasks.length ?? 0, (className) => parts.columnHandle({ className })),
                parts.columnContent({ value: id, className: "min-h-12 p-0.5" }).children(
                  (lookup(id)?.tasks ?? []).map((task) =>
                    parts.item({ value: task.id, handle: true, className: CARD }).key(task.id).children(card(task))
                  )
                )
              )
              : parts
                .item({ value: id, handle: true, className: CARD })
                .children(card(columns.flatMap((column) => column.tasks).find((task) => task.id === id)!))
          )
        )
      }
    })
  }
})

export default Demo
