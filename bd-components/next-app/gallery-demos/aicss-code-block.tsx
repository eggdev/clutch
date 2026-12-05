"use client"
import { CodeBlock } from "@/components/ui/aicss-code-block"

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

export default function Demo() {
  return (
    <div className="w-[520px]">
      <CodeBlock lang="typescript" code={code} />
    </div>
  )
}
