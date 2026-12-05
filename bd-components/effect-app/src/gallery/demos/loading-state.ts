import { LoadingState } from "@/components/ui/loading-state"
import { gated } from "../ai-start-gate.ts"

// The elapsed counter ticks from mount, so the demo mounts the loaders on a
// click and both pages are compared at the same moments after it.
export default gated("LoadingStateDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    LoadingState(h, { key: "churning", label: "Churning" }),
    LoadingState(h, { key: "reading", label: "Reading files", variant: "Dots" }),
    LoadingState(h, { key: "indexing", label: "Indexing", variant: "Orbit" })
  )
)
