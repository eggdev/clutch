"use client"
import * as React from "react"
import { PhoneInput } from "@/components/ui/phone-input"

export default function Demo() {
  const [phone, setPhone] = React.useState("")
  return (
    <div className="flex w-[360px] flex-col gap-8">
      <PhoneInput value={phone} onChange={setPhone} />
      <p className="text-sm text-muted-foreground">{`Number: ${phone || "none"}`}</p>
      <PhoneInput value="020 7946 0958" defaultCountry="GB" />
      <PhoneInput value="" disabled />
    </div>
  )
}
