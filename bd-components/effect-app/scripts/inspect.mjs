// Prints a demo's #stage DOM (tags, attributes, text nodes) on both apps, to
// find what differs when screenshots do. Usage: node scripts/inspect.mjs <demo> [selector]
import { chromium } from "playwright"
const [name, selector = "#stage"] = process.argv.slice(2)
const b = await chromium.launch()
for (const [side, base] of [["next", "http://localhost:3199"], ["effect", "http://localhost:5199"]]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
  await p.goto(`${base}/gallery/${name}`, { waitUntil: "networkidle" })
  await p.waitForSelector("#stage > *")
  await p.waitForTimeout(800)
  const dump = await p.evaluate((sel) => {
    const out = []
    const walk = (n, d) => {
      if (n.nodeType === 3) { if (n.data.length) out.push(`${"  ".repeat(d)}#text ${JSON.stringify(n.data)}`); return }
      if (n.nodeType !== 1) return
      const attrs = [...n.attributes].map((a) => `${a.name}=${JSON.stringify(a.value)}`).sort().join(" ")
      out.push(`${"  ".repeat(d)}<${n.tagName.toLowerCase()} ${attrs}>`)
      for (const c of n.childNodes) walk(c, d + 1)
    }
    walk(document.querySelector(sel), 0)
    return out.join("\n")
  }, selector)
  console.log(`===== ${side}\n${dump}`)
  await p.close()
}
await b.close()
