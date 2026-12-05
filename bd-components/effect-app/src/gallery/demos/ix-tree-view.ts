import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { TreeView, type TreeNode } from "@/components/ui/ix-tree-view"

const nodes: Array<TreeNode> = [
  {
    id: "src",
    label: "src",
    children: [
      {
        id: "src/app",
        label: "app",
        children: [
          { id: "src/app/layout", label: "layout.tsx", meta: "2 KB" },
          { id: "src/app/page", label: "page.tsx", meta: "4 KB" }
        ]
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
              { id: "src/components/ui/tabs", label: "tabs.tsx", meta: "5 KB" }
            ]
          }
        ]
      },
      {
        id: "src/lib",
        label: "lib",
        children: [{ id: "src/lib/utils", label: "utils.ts", meta: "1 KB" }]
      }
    ]
  },
  {
    id: "public",
    label: "public",
    children: [
      { id: "public/favicon", label: "favicon.ico", meta: "15 KB" },
      { id: "public/logo", label: "logo.svg", meta: "2 KB" }
    ]
  },
  { id: "package", label: "package.json", meta: "1 KB" },
  { id: "readme", label: "README.md" }
]

const Message = UiSchema.TaggedEnum({ Selected: { id: Schema.String } })

export default Html.component({
  name: "IxTreeViewDemo",
  model: Schema.Struct({ selected: Schema.String }),
  message: Message
}).make({
  init: () => ({ selected: "none" }),
  update: { Selected: ($, { id }) => $.evolve({ selected: id }) },
  view: (h, model) =>
    h.div.class("flex w-[320px] flex-col gap-4").children(
      TreeView(h, {
        key: "tree",
        label: "Project files",
        nodes,
        defaultExpanded: ["src", "src/components"],
        onSelectedChange: (id) => Message.Selected({ id })
      }),
      h.p.class("text-sm text-muted-foreground").children(`Selected: ${model.selected}`)
    )
})
