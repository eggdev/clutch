import { CodeTabs } from "@/components/ui/code-tabs"
import { stateless } from "../demo.ts"

const tabs = [
  {
    label: "TypeScript",
    lang: "ts",
    code: `import { Effect } from "effect"

const program = Effect.gen(function* () {
  const user = yield* fetchUser("42")
  return user.name
})`
  },
  {
    label: "Python",
    lang: "py",
    code: `def greet(name: str) -> str:
    return f"Hello, {name}"

print(greet("world"))`
  },
  {
    label: "Shell",
    lang: "sh",
    code: `npm install effect
npm run dev
npm run build
npm run test -- --watch
git commit -m "ship it"`
  }
]

export default stateless("CodeTabsDemo", (h) => CodeTabs(h, { key: "demo", tabs, className: "max-w-lg" }))
