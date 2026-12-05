"use client"
import { Label } from "@/components/ui/label"

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="label-demo-email">Email</Label>
        <input id="label-demo-email" type="email" placeholder="you@example.com" className="h-9 w-64 rounded-md border border-input bg-transparent px-3 text-sm" />
      </div>
      <div className="flex items-center gap-2">
        <input id="label-demo-off" type="checkbox" disabled className="peer" />
        <Label htmlFor="label-demo-off">Disabled checkbox</Label>
      </div>
    </div>
  )
}
