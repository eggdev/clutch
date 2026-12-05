import { Steps } from "@/components/ui/steps"
import { stateless } from "../demo.ts"

const steps = [
  { title: "Account", description: "Create a login" },
  { title: "Property", description: "Pick a building" },
  { title: "Lease", description: "Review terms" },
  { title: "Done" }
]

export default stateless("StepsDemo", (h) =>
  h.div.class("flex flex-col gap-10 w-[720px]").children(
    Steps(h, { steps, currentStep: 1 }),
    Steps(h, { steps: steps.slice(0, 3), currentStep: 2, orientation: "vertical" })
  )
)
