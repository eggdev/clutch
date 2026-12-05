import { ToolChip, ToolChips, type ToolRow } from "@/components/ui/tool-chips"
import { gated } from "../ai-start-gate.ts"

const rows: ReadonlyArray<ToolRow> = [
  {
    icon: "read",
    label: "Search the docs",
    chip: "retry policy",
    detail: [{ text: "3 pages matched the query." }, { text: "The newest is from last month." }]
  },
  {
    icon: "write",
    label: "Edit config",
    chip: "retry.json",
    mono: true,
    detailMono: true,
    detail: [{ text: "+ \"maxAttempts\": 4", tone: "add" }]
  }
]

export default gated("ToolChipsDemo", (h) =>
  h.div.class("flex w-[340px] flex-col gap-6").children(
    ToolChips(h, { key: "default" }),
    ToolChips(h, { key: "custom", summary: "2 tool calls", rows, diffs: [{ file: "retry.json", add: 1, del: 1 }] }),
    h.div.class("flex flex-wrap gap-2").children(
      ToolChip(h, { label: "search_docs", meta: "120ms", status: "done" }),
      ToolChip(h, { label: "edit_file", kind: "edit", status: "running" }),
      ToolChip(h, { label: "read_file", kind: "read", status: "failed" }),
      ToolChip(h, { label: "run_tests" })
    )
  )
)
