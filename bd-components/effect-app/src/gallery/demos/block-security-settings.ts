import { SecuritySettings } from "@/components/blocks/security-settings"
import { stateless } from "../demo.ts"

export default stateless("BlockSecuritySettingsDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SecuritySettings(h, { key: "security-settings" } as any))
)
