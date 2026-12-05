import { Button } from "@/components/ui/button"
import { SectionHeader } from "@/components/ui/section-header"
import { stateless } from "../demo.ts"

export default stateless("SectionHeaderDemo", (h) =>
  h.div.class("flex w-[720px] flex-col gap-8").children(
    SectionHeader(h, {
      size: "lg",
      title: "Properties",
      description: "Manage the properties in your portfolio.",
      action: Button(h, { size: "sm" }).children("Add property")
    }),
    SectionHeader(h, { size: "md", title: "Residents", description: "Leases and move-in dates." }),
    SectionHeader(h, { size: "sm", title: "Recent activity" })
  )
)
