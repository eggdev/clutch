"use client"
import { Button } from "@/components/ui/button"
import { SectionHeader } from "@/components/ui/section-header"

export default function Demo() {
  return (
    <div className="flex w-[720px] flex-col gap-8">
      <SectionHeader
        size="lg"
        title="Properties"
        description="Manage the properties in your portfolio."
        action={<Button size="sm">Add property</Button>}
      />
      <SectionHeader size="md" title="Residents" description="Leases and move-in dates." />
      <SectionHeader size="sm" title="Recent activity" />
    </div>
  )
}
