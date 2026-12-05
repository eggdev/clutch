import { SelectionToolbar } from "@/components/blocks/selection-toolbar"
import { stateless } from "../demo.ts"

export default stateless("BlockSelectionToolbarDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SelectionToolbar(h, { key: "selection-toolbar" } as any))
)
