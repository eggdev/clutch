// Capture every block and component preview of the Linear showcase as a
// reference screenshot + text + markup, for the build backlog.
import { chromium } from "/Users/clyde/dev/clutch/bd-components/effect-app/node_modules/playwright/index.mjs"
import { mkdirSync, writeFileSync, readFileSync } from "node:fs"
const OUT = "/Users/clyde/dev/clutch/bd-components/effect-app/reference/linear"
mkdirSync(OUT + "/blocks", { recursive: true }); mkdirSync(OUT + "/components", { recursive: true })
const blocks = JSON.parse(readFileSync(process.argv[2], "utf8")).map(([id]) => id)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: "dark", deviceScaleFactor: 1 })
await page.goto("https://better-design.com/design-systems/linear", { waitUntil: "networkidle", timeout: 90000 })
const meta = []
for (const id of blocks) {
  const el = page.locator(`[id="${id}"]`)
  try {
    await el.scrollIntoViewIfNeeded({ timeout: 15000 })
    await page.waitForTimeout(1800)
    const info = await el.evaluate((n) => {
      const credit = [...n.querySelectorAll("a[href^='http']")].map((a) => a.href).filter((h) => !h.includes("better-design.com"))
      return { text: n.innerText.slice(0, 4000), credit: [...new Set(credit)].slice(0, 3), h: n.getBoundingClientRect().height }
    })
    await el.screenshot({ path: `${OUT}/blocks/${id}.png`, timeout: 20000 })
    writeFileSync(`${OUT}/blocks/${id}.txt`, info.text)
    meta.push({ id, kind: "block", credit: info.credit, height: Math.round(info.h) })
    console.log("ok", id, Math.round(info.h))
  } catch (e) { console.log("FAIL", id, String(e).slice(0, 120)); meta.push({ id, kind: "block", error: String(e).slice(0, 200) }) }
}
const names = await page.$$eval("[data-component-name]", (ns) => [...new Set(ns.map((n) => n.getAttribute("data-component-name")))])
for (const name of names) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  const el = page.locator(`[data-component-name="${name}"]`).first()
  try {
    await el.scrollIntoViewIfNeeded({ timeout: 15000 }); await page.waitForTimeout(900)
    const credit = await el.evaluate((n) => { const s = n.closest("section") ?? n.parentElement; return [...new Set([...(s?.querySelectorAll("a[href^='http']") ?? [])].map((a) => a.href).filter((h) => !h.includes("better-design.com")))].slice(0, 3) })
    await el.screenshot({ path: `${OUT}/components/${slug}.png`, timeout: 20000 })
    meta.push({ id: slug, name, kind: "component", credit })
    console.log("ok", slug)
  } catch (e) { console.log("FAIL", slug, String(e).slice(0, 120)); meta.push({ id: slug, name, kind: "component", error: String(e).slice(0, 200) }) }
}
writeFileSync(`${OUT}/capture.json`, JSON.stringify(meta, null, 1))
await browser.close()
