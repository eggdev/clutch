import { stateless } from "../demo.ts"
import { MagicLink } from "@/components/blocks/magic-link"

export default stateless("BlockMagicLinkDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(MagicLink(h, { key: "magic-link" } as any))
)
