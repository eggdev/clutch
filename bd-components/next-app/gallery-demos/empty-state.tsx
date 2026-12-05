"use client"
import { FileText } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"

export default function Demo() {
  return (
    <div className="w-[640px]">
      <EmptyState
        icon={<FileText />}
        title="No files yet"
        description="Upload a file to get started."
        action={<Button size="sm">Upload</Button>}
      />
      <EmptyState title="Nothing here" description="This list has no items." />
    </div>
  )
}
