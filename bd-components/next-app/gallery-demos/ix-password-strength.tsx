"use client"
import { useState } from "react"
import { Input } from "@/components/ui/input"
import { PasswordStrength } from "@/components/ui/ix-password-strength"

export default function Demo() {
  const [value, setValue] = useState("")
  return (
    <div className="flex w-[360px] flex-col gap-3">
      <label htmlFor="pw" className="text-sm font-medium">
        Password
      </label>
      <Input id="pw" type="text" placeholder="Choose a password" value={value} onChange={(e) => setValue(e.target.value)} />
      <PasswordStrength value={value} />
    </div>
  )
}
