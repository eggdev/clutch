// Crops the same region from a demo's next and effect screenshots and stacks
// them (next on top) for a close look: node scripts/crop.mjs <png-prefix> x y w h [scale]
import { readFileSync, writeFileSync } from "node:fs"
import { PNG } from "pngjs"
const [prefix, x, y, w, h, s = "2"] = process.argv.slice(2)
const [X, Y, W, H, S] = [x, y, w, h, s].map(Number)
const out = new PNG({ width: W * S, height: H * S * 2 + 4 })
out.data.fill(255)
;["next", "effect"].forEach((side, i) => {
  const img = PNG.sync.read(readFileSync(`${prefix}-${side}.png`))
  for (let yy = 0; yy < H * S; yy++) for (let xx = 0; xx < W * S; xx++) {
    const sx = X + Math.floor(xx / S), sy = Y + Math.floor(yy / S)
    const si = (sy * img.width + sx) * 4, di = ((yy + i * (H * S + 4)) * out.width + xx) * 4
    for (let c = 0; c < 4; c++) out.data[di + c] = img.data[si + c]
  }
})
const file = `${prefix}-crop.png`
writeFileSync(file, PNG.sync.write(out))
console.log(file)
