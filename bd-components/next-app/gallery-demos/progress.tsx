"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"

export default function Demo() {
  const [value, setValue] = useState(33)
  return (
    <div className="flex w-[480px] flex-col gap-4">
      <Progress value={value} />
      <Progress />
      <div className="flex gap-3">
        <Button variant="outline" size="sm" onClick={() => setValue(Math.min(100, value + 25))}>Advance</Button>
        <Button variant="ghost" size="sm" onClick={() => setValue(0)}>Reset</Button>
      </div>
    </div>
  )
}
