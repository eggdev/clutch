"use client"
import { CopyButton } from "@/components/ui/copy-button"

// The gallery's browser denies clipboard writes, which makes the original's
// unawaited `writeText` raise an unhandled rejection, and Next's dev overlay
// shows its "1 Issue" badge for it, which a screenshot picks up. The demo gives
// both apps a clipboard that accepts every write but the text "denied", so the
// compare runs the copied state and the failed one. The component does not
// await or catch the failure in either app (the rejection is unhandled in
// both). The demo's clipboard keeps the reason in `window.__copyFailures` for a
// script to read, and rejects with a reason that carries the digest of a Next
// "not found" error, which Next's overlay skips as one of its own control-flow
// errors.
if (typeof window !== "undefined") {
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: (value: string) => {
        if (value !== "denied") return Promise.resolve()
        const rejected = Promise.reject(Object.assign(new Error("denied"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }))
        rejected.catch((error: Error) => {
          const w = window as unknown as { __copyFailures?: Array<string> }
          w.__copyFailures = [...(w.__copyFailures ?? []), String(error.message)]
        })
        return rejected
      }
    },
    configurable: true
  })
}

export default function Demo() {
  return (
    <div className="flex items-center gap-4">
      <CopyButton value="npm i effect" aria-label="Copy install command" />
      <code className="text-sm">npm i effect</code>
      <CopyButton value="short" timeout={500} aria-label="Copy short" />
      <CopyButton value="denied" aria-label="Copy denied" />
    </div>
  )
}
