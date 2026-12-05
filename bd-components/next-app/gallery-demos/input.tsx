"use client"
import { Input } from "@/components/ui/input"

export default function Demo() {
  return (
    <div className="flex flex-col gap-4 w-[320px]">
      <Input type="email" placeholder="Email" />
      <Input type="text" placeholder="Disabled" disabled />
      <Input size="sm" type="text" placeholder="Small input" />
      <Input type="text" aria-invalid="true" defaultValue="Invalid value" />
    </div>
  )
}
