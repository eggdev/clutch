"use client"
import { CodeBlock } from "@/components/ui/code-block"

// Headless browsers deny clipboard writes without a user grant, which would
// leave "Copied!" untestable. This demo resolves them, in both apps.
if (typeof navigator !== "undefined" && navigator.clipboard !== undefined) {
  Object.defineProperty(navigator.clipboard, "writeText", { value: () => Promise.resolve(), configurable: true })
}


const program = `import { Effect } from "effect"

const program = Effect.succeed(42)

Effect.runPromise(program).then(console.log)`

export default function Demo() {
  return (
    <div className="flex w-[560px] flex-col gap-6">
      <CodeBlock code="bun add effect" />
      <CodeBlock code={program} filename="program.ts" language="ts" showLineNumbers />
    </div>
  )
}
