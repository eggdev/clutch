import { LineReplay } from "@/components/blocks/line-replay"
import { stateless } from "../demo.ts"

export default stateless("BlockLineReplayDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(LineReplay(h, { key: "line-replay" } as any))
)
