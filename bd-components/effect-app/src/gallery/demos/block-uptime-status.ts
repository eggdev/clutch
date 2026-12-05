import { UptimeStatus } from "@/components/blocks/uptime-status"
import { stateless } from "../demo.ts"

export default stateless("BlockUptimeStatusDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(UptimeStatus(h, { key: "uptime-status" } as any))
)
