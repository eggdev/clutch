import { SupportWidget } from "@/components/blocks/support-widget"
import { stateless } from "../demo.ts"

export default stateless("BlockSupportWidgetDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SupportWidget(h, { key: "support-widget" } as any))
)
