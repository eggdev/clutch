import { CopyButton } from "@/components/ui/copy-button"
import { stateless } from "../demo"

// The gallery's browser denies clipboard writes, which makes the original's
// unawaited `writeText` raise an unhandled rejection, and Next's dev overlay
// shows its "1 Issue" badge for it, which a screenshot picks up. The demo gives
// both apps a clipboard that accepts every write but the text "denied", so the
// compare runs the copied state and the failed one. The component does not
// await or catch the failure in either app (the rejection is unhandled in
// both). The demo's clipboard keeps the reason in `window.__copyFailures` for a
// script to read, and rejects with a reason that carries the digest of a Next
// "not found" error, which Next's overlay skips as one of its own control-flow
// errors (and prevents the default of).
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
  // Next's dev overlay calls `preventDefault` on a rejection with that digest, so the browser logs nothing;
  // the Effect app does the same, so both apps report the same (no) page errors.
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason as { digest?: unknown } | null
    if (reason !== null && typeof reason === "object" && reason.digest === "NEXT_HTTP_ERROR_FALLBACK;404") event.preventDefault()
  })
}

export default stateless("CopyButtonDemo", (h) =>
  h.div.class("flex items-center gap-4").children(
    CopyButton(h, { key: "install", value: "npm i effect", attrs: { "aria-label": "Copy install command" } }),
    h.code.class("text-sm").children("npm i effect"),
    CopyButton(h, { key: "short", value: "short", timeout: 500, attrs: { "aria-label": "Copy short" } }),
    CopyButton(h, { key: "denied", value: "denied", attrs: { "aria-label": "Copy denied" } })
  ))
