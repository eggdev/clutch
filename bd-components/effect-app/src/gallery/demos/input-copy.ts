import { InputCopy } from "@/components/ui/input-copy"
import { stateless } from "../demo"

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

export default stateless("InputCopyDemo", (h) =>
  h.div.class("flex w-[360px] flex-col gap-6").children(
    InputCopy(h, { key: "api-key", id: "api-key", label: "API key", value: "sk_live_abc123" }),
    InputCopy(h, { key: "repo", id: "repo", value: "git@example.com:lv/clutch.git", attrs: { "aria-label": "Repository" } })
  ))
