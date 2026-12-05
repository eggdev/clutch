"use client"
import { FloatingLabelInput } from "@/components/ui/ix-floating-label"

export default function Demo() {
  return (
    <div className="flex w-[320px] flex-col gap-4">
      <FloatingLabelInput label="Email" type="email" hint="We never share it" />
      <FloatingLabelInput
        label="Display name"
        defaultValue="Ada"
        maxLength={20}
        hint="Shown on your profile"
        required
      />
      <FloatingLabelInput label="Invite code" invalid hint="That code has expired" />
      <FloatingLabelInput label="Workspace" defaultValue="Acme" disabled />
    </div>
  )
}
