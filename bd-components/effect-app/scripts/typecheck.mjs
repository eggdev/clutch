// Type-checks the project once at a time, incrementally, and prints only the
// errors in the files you name:
//
//   node scripts/typecheck.mjs tabs ix-modal charts/line
//   node scripts/typecheck.mjs src/components/blocks/seat-map.ts   (paths work too)
//
// A name that matches no file under src/components/ui, src/components/blocks or
// src/gallery/demos is an error, so a typo cannot pass as "no type errors".
//
// Several agents check types in parallel. A full `tsc` each time costs about
// 1.5 GB and two cores per run, so runs take turns through a lock directory
// and reuse .tsbuildinfo, which makes a repeat check take seconds.
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const app = join(dirname(fileURLToPath(import.meta.url)), "..")
const lock = join(app, ".typecheck.lock")
const roots = ["src/components/ui", "src/components/blocks", "src/gallery/demos"]
const names = process.argv.slice(2).map((arg) =>
  arg.replace(/^.*?\bsrc\/(components\/ui|components\/blocks|gallery\/demos)\//, "").replace(/\.tsx?$/, "")
)
const unknown = names.filter((n) => !roots.some((r) => [".ts", ".tsx"].some((ext) => existsSync(join(app, r, n + ext)))))
if (unknown.length > 0) {
  console.error(`no such file under ${roots.join(", ")}: ${unknown.join(", ")}`)
  process.exit(2)
}

const alive = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

const acquire = () => {
  for (;;) {
    try {
      mkdirSync(lock)
      writeFileSync(join(lock, "pid"), String(process.pid))
      return
    } catch {
      let owner = 0
      try {
        owner = Number(readFileSync(join(lock, "pid"), "utf8"))
      } catch {}
      if (owner && !alive(owner)) rmSync(lock, { recursive: true, force: true })
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
    }
  }
}

acquire()
let output = ""
try {
  const result = spawnSync(
    join(app, "node_modules/.bin/tsc"),
    ["--noEmit", "-p", ".", "--incremental", "--tsBuildInfoFile", ".tsbuildinfo"],
    { cwd: app, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
  )
  output = result.stdout + result.stderr
} finally {
  rmSync(lock, { recursive: true, force: true })
}
const lines = output.split("\n").filter(Boolean)
const mine = names.length === 0
  ? lines
  : lines.filter((line) => names.some((n) => new RegExp(`src/(components/ui|components/blocks|gallery/demos)/(_?)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[./(]`).test(line)))
console.log(mine.length === 0 ? "no type errors in these files" : mine.join("\n"))
process.exit(mine.length === 0 ? 0 : 1)
