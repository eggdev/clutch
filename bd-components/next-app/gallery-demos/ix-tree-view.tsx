"use client"
import { useState } from "react"
import { TreeView, type TreeNode } from "@/components/ui/ix-tree-view"

const nodes: TreeNode[] = [
  {
    id: "src",
    label: "src",
    children: [
      {
        id: "src/app",
        label: "app",
        children: [
          { id: "src/app/layout", label: "layout.tsx", meta: "2 KB" },
          { id: "src/app/page", label: "page.tsx", meta: "4 KB" },
        ],
      },
      {
        id: "src/components",
        label: "components",
        children: [
          { id: "src/components/button", label: "button.tsx", meta: "3 KB" },
          { id: "src/components/card", label: "card.tsx", meta: "1 KB" },
          {
            id: "src/components/ui",
            label: "ui",
            children: [
              { id: "src/components/ui/input", label: "input.tsx", meta: "1 KB" },
              { id: "src/components/ui/tabs", label: "tabs.tsx", meta: "5 KB" },
            ],
          },
        ],
      },
      {
        id: "src/lib",
        label: "lib",
        children: [{ id: "src/lib/utils", label: "utils.ts", meta: "1 KB" }],
      },
    ],
  },
  {
    id: "public",
    label: "public",
    children: [
      { id: "public/favicon", label: "favicon.ico", meta: "15 KB" },
      { id: "public/logo", label: "logo.svg", meta: "2 KB" },
    ],
  },
  { id: "package", label: "package.json", meta: "1 KB" },
  { id: "readme", label: "README.md" },
]

export default function Demo() {
  const [selected, setSelected] = useState("none")
  return (
    <div className="flex w-[320px] flex-col gap-4">
      <TreeView
        label="Project files"
        nodes={nodes}
        defaultExpanded={["src", "src/components"]}
        onSelectedChange={setSelected}
      />
      <p className="text-sm text-muted-foreground">{`Selected: ${selected}`}</p>
    </div>
  )
}
