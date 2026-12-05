import { ConnectedScatter } from "@/components/blocks/connected-scatter"
import { stateless } from "../demo.ts"

export default stateless("BlockConnectedScatterDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ConnectedScatter(h, { key: "connected-scatter" } as any))
)
