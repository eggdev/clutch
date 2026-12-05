"use client"
import { InputGroup } from "@/components/ui/input-group"
import { Input } from "@/components/ui/input"

export default function Demo() {
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <InputGroup prefix="https://" suffix=".com">
        <Input placeholder="mysite" aria-label="Site" />
      </InputGroup>
      <InputGroup prefix="$">
        <Input placeholder="0.00" aria-label="Amount" />
      </InputGroup>
      <InputGroup suffix="kg" size="sm">
        <Input placeholder="Weight" aria-label="Weight" />
      </InputGroup>
      <InputGroup prefix="@" error>
        <Input defaultValue="taken-name" aria-label="Handle" />
      </InputGroup>
      <InputGroup prefix="ID" disabled>
        <Input placeholder="Disabled" disabled aria-label="Disabled" />
      </InputGroup>
    </div>
  )
}
