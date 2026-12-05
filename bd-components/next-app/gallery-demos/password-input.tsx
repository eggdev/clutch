"use client"
import { PasswordInput } from "@/components/ui/password-input"

export default function Demo() {
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <PasswordInput placeholder="Password" />
      <PasswordInput placeholder="Disabled" disabled />
    </div>
  )
}
