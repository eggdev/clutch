import { AiCssCodeBlock } from "@/components/ui/aicss-code-block"
import { stateless } from "../demo.ts"

// Headless browsers deny clipboard writes without a user grant. The original
// ignores the result of the write, so this stub only keeps the console quiet.
// It is the same in both apps.
if (typeof navigator !== "undefined" && navigator.clipboard !== undefined) {
  Object.defineProperty(navigator.clipboard, "writeText", { value: () => Promise.resolve(), configurable: true })
}

const code = `export function getToken() {
  const t = cookies.get("session");
  if (!t) throw new Error("no session");
  return t;
}`

export default stateless("AiCssCodeBlockDemo", (h) =>
  h.div.class("w-[520px]").children(AiCssCodeBlock(h, { key: "code", lang: "typescript", code }))
)
