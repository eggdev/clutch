import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { FileText, Icon } from "@/lib/icons"
import { stateless } from "../demo.ts"

export default stateless("EmptyStateDemo", (h) =>
  h.div.class("w-[640px]").children(
    EmptyState(h, {
      icon: Icon(h, FileText),
      title: "No files yet",
      description: "Upload a file to get started.",
      action: Button(h, { size: "sm" }).children("Upload")
    }),
    EmptyState(h, { title: "Nothing here", description: "This list has no items." })
  )
)
