import { SettingsCommand } from "@/components/blocks/settings-command"
import { stateless } from "../demo.ts"

export default stateless("BlockSettingsCommandDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SettingsCommand(h, { key: "settings-command" } as any))
)
