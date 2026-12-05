import { ReleaseReadiness } from "@/components/blocks/release-readiness"
import { stateless } from "../demo.ts"

export default stateless("BlockReleaseReadinessDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ReleaseReadiness(h, { key: "release-readiness" } as any))
)
