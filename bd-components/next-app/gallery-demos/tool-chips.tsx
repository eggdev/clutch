"use client"
import { StartGate } from "./ai-start-gate"
import { ToolChip, ToolChips, type ToolRow } from "@/components/ui/tool-chips"

const rows: ToolRow[] = [
  {
    icon: "read",
    label: "Search the docs",
    chip: "retry policy",
    detail: [{ text: "3 pages matched the query." }, { text: "The newest is from last month." }],
  },
  {
    icon: "write",
    label: "Edit config",
    chip: "retry.json",
    mono: true,
    detailMono: true,
    detail: [{ text: '+ "maxAttempts": 4', tone: "add" }],
  },
]

export default function Demo() {
  return (
    <StartGate>
      <div className="flex w-[340px] flex-col gap-6">
        <ToolChips />
        <ToolChips summary="2 tool calls" rows={rows} diffs={[{ file: "retry.json", add: 1, del: 1 }]} />
        <div className="flex flex-wrap gap-2">
          <ToolChip label="search_docs" meta="120ms" status="done" />
          <ToolChip label="edit_file" kind="edit" status="running" />
          <ToolChip label="read_file" kind="read" status="failed" />
          <ToolChip label="run_tests" />
        </div>
      </div>
    </StartGate>
  )
}
