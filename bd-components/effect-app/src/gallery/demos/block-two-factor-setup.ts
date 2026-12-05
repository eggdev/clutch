import { stateless } from "../demo.ts"
import { TwoFactorSetup } from "@/components/blocks/two-factor-setup"

export default stateless("BlockTwoFactorSetupDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(TwoFactorSetup(h, { key: "two-factor-setup" } as any))
)
