// Side-by-side check of a demo in next-app (the React baseline) and
// effect-app (the Effect UI port).
//
//   node scripts/compare.mjs button badge         # light theme
//   node scripts/compare.mjs --dark button        # light and dark
//   node scripts/compare.mjs --all                # every effect-app demo
//
// The baseline is a production build of next-app on :3299
// (`GALLERY_BASELINE_BUILD=1 next build && next start -p 3299`): production
// React, as it ships (no Strict Mode double effects, no dev render cost).
// NEXT_URL=http://localhost:3199 compares against the dev server instead.
// effect-app runs on :5199 (`bun run dev`). For each demo it screenshots both
// pages, runs the steps in gallery-steps/<name>.json on both (clicks, keys,
// hovers) with a screenshot at each "snap", and diffs every pair with
// pixelmatch. Output goes to .compare/<name>/ and .compare/report.json.
// Exit code 1 when any pair differs by more than the threshold.
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import pixelmatch from "pixelmatch"
import { chromium } from "playwright"
import { PNG } from "pngjs"

const here = dirname(fileURLToPath(import.meta.url))
const app = join(here, "..")
const out = join(app, ".compare")
const NEXT = process.env.NEXT_URL ?? "http://localhost:3299"
const EFFECT = process.env.EFFECT_URL ?? "http://localhost:5199"
// Share of pixels allowed to differ (after pixelmatch's anti-aliasing filter).
const THRESHOLD = Number(process.env.THRESHOLD ?? 0.002)

const args = process.argv.slice(2)
const dark = args.includes("--dark")
const all = args.includes("--all")
let names = args.filter((a) => !a.startsWith("--"))
if (all) {
  names = readdirSync(join(app, "src/gallery/demos"))
    .filter((f) => f.endsWith(".ts"))
    .map((f) => f.slice(0, -3))
    .sort()
}
if (names.length === 0) {
  console.error("usage: node scripts/compare.mjs [--dark] [--all] <demo>...")
  process.exit(2)
}

execFileSync("node", [join(here, "gen-registry.mjs")], { stdio: "ignore" })

const schemes = dark ? ["light", "dark"] : ["light"]
const browser = await chromium.launch()
const report = existsSync(join(out, "report.json")) ? JSON.parse(readFileSync(join(out, "report.json"), "utf8")) : {}
let failed = 0

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready)
  // Let springs and enter animations finish. JS-driven animations (motion)
  // are not paused by the screenshot option, so wait them out.
  await page.waitForTimeout(Number(process.env.SETTLE_MS ?? 1200))
}

const shoot = (page, file) =>
  page.screenshot({ path: file, fullPage: true, animations: "disabled", caret: "hide" })

const runStep = async (page, step) => {
  const target = () => {
    if (step.role) return page.getByRole(step.role, { name: step.name, exact: step.exact ?? false }).nth(step.nth ?? 0)
    if (step.text) return page.getByText(step.text, { exact: step.exact ?? false }).nth(step.nth ?? 0)
    if (step.label) return page.getByLabel(step.label, { exact: step.exact ?? false }).nth(step.nth ?? 0)
    if (step.placeholder) return page.getByPlaceholder(step.placeholder).nth(step.nth ?? 0)
    if (step.selector) return page.locator(step.selector).nth(step.nth ?? 0)
    return undefined
  }
  switch (step.action) {
    case "click":
      return target().click({ timeout: 5000, force: step.force ?? false })
    case "dblclick":
      return target().dblclick({ timeout: 5000, force: step.force ?? false })
    case "hover":
      return target().hover({ timeout: 5000 })
    case "focus":
      return target().focus({ timeout: 5000 })
    case "fill":
      return target().fill(step.value, { timeout: 5000 })
    case "type":
      return step.role || step.text || step.label || step.placeholder || step.selector
        ? target().pressSequentially(step.value, { timeout: 5000 })
        : page.keyboard.type(step.value)
    case "press":
      return step.role || step.text || step.label || step.selector
        ? target().press(step.key, { timeout: 5000 })
        : page.keyboard.press(step.key)
    case "wait":
      return page.waitForTimeout(step.ms ?? 300)
    case "mouse":
      return page.mouse.move(step.x, step.y, { steps: step.steps ?? 1 })
    case "wheel":
      return page.mouse.wheel(step.dx ?? 0, step.dy ?? 0)
    case "down":
      return page.mouse.down({ button: step.button ?? "left" })
    case "up":
      return page.mouse.up({ button: step.button ?? "left" })
    case "keydown":
      return page.keyboard.down(step.key)
    case "keyup":
      return page.keyboard.up(step.key)
    case "paste":
      // A real, bubbling, cancelable paste event with `value` as text/plain,
      // dispatched on the focused element (or the target when one is given).
      // A synthetic event does not insert text itself, so a component that
      // does not preventDefault sees no change in either app.
      if (target()) await target().focus({ timeout: 5000 })
      return page.evaluate((text) => {
        const data = new DataTransfer()
        data.setData("text/plain", text)
        document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }))
      }, step.value)
    case "touch": {
      // Raw touch points through CDP: `type` is start, move or end; `points`
      // is [{ x, y }] (two points pinch). The context gets hasTouch only for
      // demos whose steps touch, so other demos keep a mouse-only page.
      const cdp = (page.__cdp ??= await page.context().newCDPSession(page))
      const type = { start: "touchStart", move: "touchMove", end: "touchEnd", cancel: "touchCancel" }[step.type]
      if (!type) throw new Error(`unknown touch type ${step.type}`)
      const points = (step.points ?? []).map((p, id) => ({ x: p.x, y: p.y, id }))
      return cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : points })
    }
    default:
      throw new Error(`unknown step ${step.action}`)
  }
}

const diff = (a, b, file) => {
  const A = PNG.sync.read(readFileSync(a))
  const B = PNG.sync.read(readFileSync(b))
  const width = Math.max(A.width, B.width)
  const height = Math.max(A.height, B.height)
  const pad = (img) => {
    if (img.width === width && img.height === height) return img
    const p = new PNG({ width, height })
    p.data.fill(255)
    PNG.bitblt(img, p, 0, 0, img.width, img.height, 0, 0)
    return p
  }
  const pa = pad(A)
  const pb = pad(B)
  const d = new PNG({ width, height })
  const pixels = pixelmatch(pa.data, pb.data, d.data, width, height, { threshold: 0.1 })
  writeFileSync(file, PNG.sync.write(d))
  // Threshold 0 with anti-aliased pixels counted: any byte that differs. The
  // 0.1 metric above gates; this one shows low-contrast differences it skips.
  const strict = pixelmatch(pa.data, pb.data, null, width, height, { threshold: 0, includeAA: true })
  // The page-wide ratio hides a small element in the wrong place (a 120x40
  // tooltip is 0.5% of the page). `blob` is the share of differing pixels in
  // the densest 32x32 tile of the gating diff, which pixelmatch paints pure
  // red: anti-aliasing noise scatters, a misplaced element fills its tile.
  const T = 32
  const cols = Math.ceil(width / T)
  const tiles = new Uint32Array(cols * Math.ceil(height / T))
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      if (d.data[i] === 255 && d.data[i + 1] === 0 && d.data[i + 2] === 0) tiles[((y / T) | 0) * cols + ((x / T) | 0)]++
    }
  }
  let blob = 0
  for (const c of tiles) if (c > blob) blob = c
  return {
    pixels,
    ratio: pixels / (width * height),
    strict: strict / (width * height),
    blob: blob / (T * T),
    size: { next: [A.width, A.height], effect: [B.width, B.height] }
  }
}

for (const name of names) {
  const dir = join(out, name)
  mkdirSync(dir, { recursive: true })
  const stepsFile = join(app, "gallery-steps", `${name}.json`)
  const steps = existsSync(stepsFile) ? JSON.parse(readFileSync(stepsFile, "utf8")) : []
  report[name] = {}
  for (const scheme of schemes) {
    const shots = { next: [], effect: [] }
    const errors = { next: [], effect: [] }
    const texts = {}
    for (const [side, base] of [["next", NEXT], ["effect", EFFECT]]) {
     // A dev-server reload mid-run (another file saved, a new demo added to
     // the glob) resets the page; that run says nothing about the port, so it
     // is run again. Any other failure counts.
     for (let attempt = 0; attempt < 8; attempt++) {
      shots[side] = []
      errors[side] = []
      let reloaded = false
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: steps.some((s) => s.action === "touch"), colorScheme: scheme, reducedMotion: process.env.REDUCED_MOTION ? "reduce" : "no-preference" })
      const page = await context.newPage()
      page.on("pageerror", (e) => errors[side].push(String(e.message).slice(0, 300)))
      page.on("console", (m) => {
        if (m.type() === "error") errors[side].push(m.text().slice(0, 300))
      })
      try {
        await page.goto(`${base}/gallery/${name}`, { waitUntil: "networkidle", timeout: 60000 })
        page.on("framenavigated", (frame) => {
          if (frame === page.mainFrame()) reloaded = true
        })
        // Vite swaps modules in place without navigating; that resets state
        // as surely as a reload.
        page.on("console", (m) => {
          if (/\[vite\] (hot updated|page reload)|\[Fast Refresh\]/.test(m.text())) reloaded = true
        })
        await page.waitForSelector("#stage > *", { timeout: 30000 })
        await settle(page)
        texts[side] = await page.locator("#stage").innerText()
        const first = join(dir, `${scheme}-0-initial-${side}.png`)
        await shoot(page, first)
        shots[side].push(["0-initial", first])
        let n = 1
        for (const step of steps) {
          if (step.action === "snap") {
            await page.waitForTimeout(step.ms ?? 900)
            const file = join(dir, `${scheme}-${n}-${step.label ?? "snap"}-${side}.png`)
            await shoot(page, file)
            shots[side].push([`${n}-${step.label ?? "snap"}`, file])
            n++
          } else {
            await runStep(page, step)
          }
        }
      } catch (e) {
        errors[side].push(`harness: ${String(e.message).split("\n")[0]}`)
      }
      await context.close()
      if (!reloaded) break
      console.log(`  ${name} [${scheme}] ${side}: the page reloaded during the run, running it again`)
     }
    }
    const results = []
    for (let i = 0; i < Math.max(shots.next.length, shots.effect.length); i++) {
      const a = shots.next[i]
      const b = shots.effect[i]
      if (!a || !b) {
        results.push({ label: (a ?? b)[0], missing: !a ? "next" : "effect", ratio: 1 })
        continue
      }
      results.push({ label: a[0], ...diff(a[1], b[1], join(dir, `${scheme}-${a[0]}-diff.png`)) })
    }
    const textMatch = texts.next === texts.effect
    const worst = Math.max(0, ...results.map((r) => r.ratio))
    const strictWorst = Math.max(0, ...results.map((r) => r.strict ?? 0))
    const blobWorst = Math.max(0, ...results.map((r) => r.blob ?? 0))
    const ok = worst <= THRESHOLD && errors.effect.length === 0
    if (!ok) failed++
    report[name][scheme] = { ok, worst, strictWorst, blobWorst, textMatch, results, errors }
    console.log(
      `${ok ? "PASS" : "FAIL"} ${name} [${scheme}] worst=${(worst * 100).toFixed(3)}% strict=${(strictWorst * 100).toFixed(3)}% blob=${(blobWorst * 100).toFixed(0)}% text=${textMatch ? "same" : "DIFFERENT"}` +
        results.map((r) => ` ${r.label}:${r.missing ? `missing-${r.missing}` : (r.ratio * 100).toFixed(3) + "%"}`).join("") +
        (errors.effect.length ? ` effect-errors=${JSON.stringify(errors.effect.slice(0, 3))}` : "") +
        (errors.next.length ? ` next-errors=${JSON.stringify(errors.next.slice(0, 2))}` : "")
    )
    if (!textMatch) {
      console.log(`  next text:   ${JSON.stringify((texts.next ?? "").slice(0, 300))}`)
      console.log(`  effect text: ${JSON.stringify((texts.effect ?? "").slice(0, 300))}`)
    }
  }
}

await browser.close()
mkdirSync(out, { recursive: true })
writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2))
console.log(`screenshots and diffs: ${out}/<demo>/`)
process.exit(failed > 0 ? 1 : 0)
