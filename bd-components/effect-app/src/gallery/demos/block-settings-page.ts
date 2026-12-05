import { SettingsPage } from "@/components/blocks/settings-page"
import { stateless } from "../demo.ts"

export default stateless("BlockSettingsPageDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SettingsPage(h, { key: "settings-page" } as any))
)
