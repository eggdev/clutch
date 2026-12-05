"use client"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { OtpInput, type OtpInputHandle, type OtpStatus } from "@/components/ui/ix-otp-input"

export default function Demo() {
  const [status, setStatus] = useState<OtpStatus>("idle")
  const handle = useRef<OtpInputHandle>(null)
  return (
    <div className="flex w-[420px] flex-col gap-8">
      <OtpInput
        ref={handle}
        status={status}
        hint="Enter the 6-digit code"
        errorMessage="That code did not match"
        successMessage="Code accepted"
        onChange={() => setStatus((s) => (s === "idle" ? s : "idle"))}
        onComplete={(value) => setStatus(value === "123456" ? "success" : "error")}
      />
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => handle.current?.clear()}>
          Clear
        </Button>
        <Button variant="outline" size="sm" onClick={() => handle.current?.focus()}>
          Focus first
        </Button>
      </div>
      <OtpInput length={4} mode="alphanumeric" defaultValue="A1" groupEvery={2} label="Access code" hint="Letters and digits" />
    </div>
  )
}
