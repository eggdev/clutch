import { stateless } from "../demo.ts"
import { EnvVariables } from "@/components/blocks/env-variables"

export default stateless("BlockEnvVariablesDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(EnvVariables(h, { key: "env-variables" } as any))
    )
)
