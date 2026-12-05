import { MultiStepForm } from "@/components/blocks/multi-step-form"
import { stateless } from "../demo.ts"

export default stateless("BlockMultiStepFormDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(MultiStepForm(h, { key: "multi-step-form" } as any))
)
