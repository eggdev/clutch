// Screenshots a block demo and puts it beside its showcase reference, for
// blocks that have no React original to compare against.
//
//   node scripts/shot.mjs block-issue-tracker reference/linear/components/issue-tracker.png
//   node scripts/shot.mjs block-pricing-calculator reference/linear/blocks/pricing-calculator.png --light
//
// Writes .compare/blocks/<demo>-<scheme>.png (the demo's #stage) and
// .compare/blocks/<demo>-<scheme>-side.png (reference left, ours right).
// Dark is the default: the Linear showcase is dark.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { chromium } from "playwright"
import { PNG } from "pngjs"

const args = process.argv.slice(2)
const [name, ref] = args.filter((a) => !a.startsWith("--"))
if (!name) {
  console.error("usage: node scripts/shot.mjs <demo> [reference.png] [--light] [--width=1440]")
  process.exit(1)
}
const scheme = args.includes("--light") ? "light" : "dark"
const width = Number(args.find((a) => a.startsWith("--width="))?.slice(8) ?? 1440)
const base = process.env.EFFECT_URL ?? "http://localhost:5199"
const out = new URL("../.compare/blocks/", import.meta.url).pathname
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: scheme })
const errors = []
page.on("pageerror", (e) => errors.push(String(e)))
page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
await page.goto(`${base}/gallery/${name}`, { waitUntil: "networkidle" })
await page.waitForSelector("#stage > *", { timeout: 15000 })
await page.waitForTimeout(Number(process.env.SETTLE_MS ?? 1200))
const file = `${out}${name}-${scheme}.png`
await page.locator("#stage > *").first().screenshot({ path: file })
await browser.close()

if (ref) {
  const a = PNG.sync.read(readFileSync(ref))
  const b = PNG.sync.read(readFileSync(file))
  const gap = 24
  const side = new PNG({ width: a.width + gap + b.width, height: Math.max(a.height, b.height) })
  side.data.fill(255)
  PNG.bitblt(a, side, 0, 0, a.width, a.height, 0, 0)
  PNG.bitblt(b, side, 0, 0, b.width, b.height, a.width + gap, 0)
  writeFileSync(`${out}${name}-${scheme}-side.png`, PNG.sync.write(side))
  console.log(`side by side: ${out}${name}-${scheme}-side.png (reference ${a.width}x${a.height}, ours ${b.width}x${b.height})`)
}
console.log(`ours: ${file}`)
if (errors.length) console.log(`page errors:\n  ${errors.join("\n  ")}`)
