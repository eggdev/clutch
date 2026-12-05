"use client"
import * as React from "react"
import { NativeSelect } from "@/components/ui/native-select"

export default function Demo() {
  const [fruit, setFruit] = React.useState("banana")
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <NativeSelect aria-label="Fruit" value={fruit} onChange={(e) => setFruit(e.target.value)}>
        <option value="apple">Apple</option>
        <option value="banana">Banana</option>
        <option value="cherry">Cherry</option>
      </NativeSelect>
      <p className="text-sm text-muted-foreground">{`Selected: ${fruit}`}</p>
      <NativeSelect aria-label="Error" error defaultValue="a">
        <option value="a">With error</option>
        <option value="b">Other</option>
      </NativeSelect>
      <NativeSelect aria-label="Disabled" disabled defaultValue="a">
        <option value="a">Disabled</option>
      </NativeSelect>
    </div>
  )
}
