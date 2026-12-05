import { CodeBlock } from "@/components/ui/code-block"
import { stateless } from "../demo.ts"

// Headless browsers deny clipboard writes without a user grant, which would
// leave "Copied!" untestable. This demo resolves them, in both apps.
if (typeof navigator !== "undefined" && navigator.clipboard !== undefined) {
  Object.defineProperty(navigator.clipboard, "writeText", { value: () => Promise.resolve(), configurable: true })
}


const program = `import { Effect } from "effect"

const program = Effect.succeed(42)

Effect.runPromise(program).then(console.log)`

export default stateless("CodeBlockDemo", (h) =>
  h.div.class("flex w-[560px] flex-col gap-6").children(
    CodeBlock(h, { key: "install", code: "bun add effect" }),
    CodeBlock(h, { key: "program", code: program, filename: "program.ts", language: "ts", showLineNumbers: true })
  )
)
