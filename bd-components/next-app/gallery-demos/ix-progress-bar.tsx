"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { ProgressBar } from "@/components/ui/ix-progress-bar"

export default function Demo() {
  const [value, setValue] = useState<number | null>(25)
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <ProgressBar value={value} label="Uploading" />
      <ProgressBar value={60} label="Storage" />
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setValue(0)}>0%</Button>
        <Button variant="outline" size="sm" onClick={() => setValue(65)}>65%</Button>
        <Button variant="outline" size="sm" onClick={() => setValue(100)}>100%</Button>
        <Button variant="outline" size="sm" onClick={() => setValue(null)}>Indeterminate</Button>
      </div>
    </div>
  )
}
