import { HelpCenter } from "@/components/blocks/help-center"
import { stateless } from "../demo.ts"

export default stateless("BlockHelpCenterDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(HelpCenter(h, { key: "help-center" } as any))
)
