"use client"
import { useState } from "react"
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp"

export default function Demo() {
  const [value, setValue] = useState("")
  const [done, setDone] = useState("none")
  // A parent that only accepts digits: it keeps its value when the change has anything else.
  const [digits, setDigits] = useState("")
  const [tries, setTries] = useState(0)
  const [rejected, setRejected] = useState(0)
  return (
    <div className="flex w-[480px] flex-col gap-6">
      <InputOTP maxLength={6} value={value} onChange={setValue} onComplete={(code) => setDone(code)} aria-label="Verification code">
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>
      <p className="text-sm text-muted-foreground">{`Value: ${value || "empty"}, completed: ${done}`}</p>
      <InputOTP maxLength={4} pattern="^[0-9]+$" aria-label="PIN">
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
          <InputOTPSlot index={3} />
        </InputOTPGroup>
      </InputOTP>
      <InputOTP maxLength={6} pasteTransformer={(text) => text.replace(/\D/g, "")} aria-label="Pasted code">
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPGroup>
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>
      <InputOTP maxLength={4} pushPasswordManagerStrategy="none" noScriptCSSFallback={null} aria-label="Plain code">
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
          <InputOTPSlot index={3} />
        </InputOTPGroup>
      </InputOTP>
      <InputOTP maxLength={4} value="12" disabled aria-label="Locked code">
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
          <InputOTPSlot index={3} />
        </InputOTPGroup>
      </InputOTP>
      <InputOTP
        maxLength={6}
        value={digits}
        onChange={(next) => {
          setTries((n) => n + 1)
          if (/^\d*$/.test(next)) setDigits(next)
          else setRejected((n) => n + 1)
        }}
        aria-label="Digits only"
      >
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>
      <p className="text-sm text-muted-foreground">{`Digits: ${digits || "empty"}, changes: ${tries}, refused: ${rejected}`}</p>
      <div className="flex gap-2">
        <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setDigits("424242")}>
          Fill digits
        </button>
        <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setDigits("")}>
          Clear digits
        </button>
      </div>
    </div>
  )
}
