"use client"
import { InputCopy } from "@/components/ui/input-copy"

// The gallery's browser denies clipboard writes, which makes the original's
// unawaited `writeText` raise an unhandled rejection (Next's dev overlay shows
// it). The demo gives both apps a clipboard that accepts the write, so the
// compare runs the copied state. The failure path is checked in a script.
if (typeof window !== "undefined") {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: () => Promise.resolve() },
    configurable: true
  })
}

export default function Demo() {
  return (
    <div className="flex w-[360px] flex-col gap-6">
      <InputCopy id="api-key" label="API key" value="sk_live_abc123" />
      <InputCopy id="repo" value="git@example.com:lv/clutch.git" aria-label="Repository" />
    </div>
  )
}
