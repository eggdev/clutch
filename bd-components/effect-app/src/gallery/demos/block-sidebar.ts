import { SidebarBlock } from "@/components/blocks/sidebar"
import { stateless } from "../demo.ts"

export default stateless("BlockSidebarDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SidebarBlock(h, { key: "sidebar" } as any))
)
