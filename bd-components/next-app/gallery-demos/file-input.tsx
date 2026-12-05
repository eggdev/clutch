"use client"
import * as React from "react"
import { FileInput } from "@/components/ui/file-input"

export default function Demo() {
  const [count, setCount] = React.useState(0)
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <FileInput multiple accept=".png,.jpg" maxSize={5 * 1024 * 1024} onFileChange={(files) => setCount(files.length)} aria-label="Images" />
      <p className="text-sm text-muted-foreground">{`Files: ${count}`}</p>
      <FileInput aria-label="Single" />
      <FileInput disabled aria-label="Disabled" />
    </div>
  )
}
