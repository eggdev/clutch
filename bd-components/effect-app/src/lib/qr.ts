// A small QR code encoder: byte mode, error correction level M, versions 1 to
// 10 (up to 213 bytes). No dependencies and no network. `qrEncode` returns the
// module grid; `qrPath` turns it into one SVG path (a unit square per dark
// module run) for an `<svg viewBox="0 0 size size">`.

/** `true` is a dark module. Row `y`, column `x`. */
export type QrGrid = ReadonlyArray<ReadonlyArray<boolean>>

// Level M, per version 1..10: error correction codewords per block, then the
// blocks as [count, data codewords per block] pairs.
const BLOCKS: ReadonlyArray<{ readonly ec: number; readonly groups: ReadonlyArray<readonly [number, number]> }> = [
  { ec: 10, groups: [[1, 16]] },
  { ec: 16, groups: [[1, 28]] },
  { ec: 26, groups: [[1, 44]] },
  { ec: 18, groups: [[2, 32]] },
  { ec: 24, groups: [[2, 43]] },
  { ec: 16, groups: [[4, 27]] },
  { ec: 18, groups: [[4, 31]] },
  { ec: 22, groups: [[2, 38], [2, 39]] },
  { ec: 22, groups: [[3, 36], [2, 37]] },
  { ec: 26, groups: [[4, 43], [1, 44]] }
]

const ALIGNMENT: ReadonlyArray<ReadonlyArray<number>> = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50]
]

export const QR_MAX_BYTES = 213

const dataCodewords = (version: number) => BLOCKS[version - 1]!.groups.reduce((n, [count, size]) => n + count * size, 0)
const countBits = (version: number) => (version >= 10 ? 16 : 8)

// ----- Reed-Solomon over GF(256), polynomial 0x11D -------------------------

const EXP = new Array<number>(512)
const LOG = new Array<number>(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x
    LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]!
}
const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a]! + LOG[b]!]!)

const generator = (degree: number) => {
  let poly = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    poly.forEach((coef, j) => {
      next[j] = next[j]! ^ coef
      next[j + 1] = next[j + 1]! ^ mul(coef, EXP[i]!)
    })
    poly = next
  }
  return poly
}

const remainder = (data: ReadonlyArray<number>, degree: number) => {
  const gen = generator(degree)
  const rem = new Array<number>(degree).fill(0)
  for (const byte of data) {
    const factor = byte ^ rem.shift()!
    rem.push(0)
    for (let i = 0; i < degree; i++) rem[i] = rem[i]! ^ mul(gen[i + 1]!, factor)
  }
  return rem
}

// ----- Codewords -----------------------------------------------------------

const utf8 = (text: string) => Array.from(new TextEncoder().encode(text))

const buildCodewords = (bytes: ReadonlyArray<number>, version: number) => {
  const capacity = dataCodewords(version)
  const bits: Array<number> = []
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  push(0b0100, 4)
  push(bytes.length, countBits(version))
  bytes.forEach((b) => push(b, 8))
  push(0, Math.min(4, capacity * 8 - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  const data: Array<number> = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2))
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad)

  const { ec, groups } = BLOCKS[version - 1]!
  const dataBlocks: Array<Array<number>> = []
  let at = 0
  for (const [count, size] of groups) {
    for (let i = 0; i < count; i++) {
      dataBlocks.push(data.slice(at, at + size))
      at += size
    }
  }
  const ecBlocks = dataBlocks.map((block) => remainder(block, ec))
  const out: Array<number> = []
  const longest = Math.max(...dataBlocks.map((b) => b.length))
  for (let i = 0; i < longest; i++) dataBlocks.forEach((block) => i < block.length && out.push(block[i]!))
  for (let i = 0; i < ec; i++) ecBlocks.forEach((block) => out.push(block[i]!))
  return out
}

// ----- The matrix ----------------------------------------------------------

const MASKS: ReadonlyArray<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
]

/** BCH(15,5) format bits for level M (bits 00) and `mask`, with the standard xor. */
const formatBits = (mask: number) => {
  const data = (0b00 << 3) | mask
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  return ((data << 10) | rem) ^ 0x5412
}

/** BCH(18,6) version bits, versions 7 and up. */
const versionBits = (version: number) => {
  let rem = version
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
  return (version << 12) | rem
}

const penalty = (grid: ReadonlyArray<ReadonlyArray<boolean>>) => {
  const n = grid.length
  let score = 0
  const runs = (line: ReadonlyArray<boolean>) => {
    let run = 1
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++
      else {
        if (run >= 5) score += run - 2
        run = 1
      }
    }
  }
  const finderLike = (line: ReadonlyArray<boolean>) => {
    const a = [true, false, true, true, true, false, true, false, false, false, false]
    const b = [false, false, false, false, true, false, true, true, true, false, true]
    for (let i = 0; i + 11 <= line.length; i++) {
      if (a.every((v, k) => line[i + k] === v)) score += 40
      if (b.every((v, k) => line[i + k] === v)) score += 40
    }
  }
  for (let y = 0; y < n; y++) {
    runs(grid[y]!)
    finderLike(grid[y]!)
  }
  for (let x = 0; x < n; x++) {
    const column = grid.map((row) => row[x]!)
    runs(column)
    finderLike(column)
  }
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = grid[y]![x]
      if (c === grid[y]![x + 1] && c === grid[y + 1]![x] && c === grid[y + 1]![x + 1]) score += 3
    }
  }
  const dark = grid.reduce((sum, row) => sum + row.filter(Boolean).length, 0)
  score += (Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1) * 10
  return score
}

const buildMatrix = (codewords: ReadonlyArray<number>, version: number): QrGrid => {
  const size = 17 + 4 * version
  const base = Array.from({ length: size }, () => Array.from({ length: size }, () => false))
  const reserved = Array.from({ length: size }, () => Array.from({ length: size }, () => false))
  const put = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    base[y]![x] = dark
    reserved[y]![x] = true
  }

  const finder = (ox: number, oy: number) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const ring = dx === 0 || dx === 6 || dy === 0 || dy === 6
        const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
        put(ox + dx, oy + dy, dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (ring || core))
      }
    }
  }
  finder(0, 0)
  finder(size - 7, 0)
  finder(0, size - 7)

  for (let i = 8; i < size - 8; i++) {
    put(i, 6, i % 2 === 0)
    put(6, i, i % 2 === 0)
  }

  const centers = ALIGNMENT[version - 1]!
  for (const cy of centers) {
    for (const cx of centers) {
      const onFinder = (cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)
      if (onFinder) continue
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) put(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
      }
    }
  }

  // Reserve the format areas (written per mask) and the always-dark module.
  for (let i = 0; i < 9; i++) {
    put(8, i, false)
    put(i, 8, false)
  }
  for (let i = 0; i < 8; i++) {
    put(size - 1 - i, 8, false)
    put(8, size - 1 - i, false)
  }
  put(8, size - 8, true)

  if (version >= 7) {
    const bits = versionBits(version)
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      put(a, b, dark)
      put(b, a, dark)
    }
  }

  // Data bits snake up and down two-column strips from the right edge,
  // skipping the vertical timing column; each strip pair alternates direction.
  const bits: Array<boolean> = []
  codewords.forEach((cw) => {
    for (let i = 7; i >= 0; i--) bits.push(((cw >>> i) & 1) === 1)
  })
  const place = (mask: number) => {
    const grid = base.map((row) => row.slice())
    let k = 0
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5
      for (let v = 0; v < size; v++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j
          const y = (right + 1) & 2 ? v : size - 1 - v
          if (reserved[y]![x]) continue
          const bit = k < bits.length ? bits[k]! : false
          k++
          grid[y]![x] = bit !== MASKS[mask]!(x, y)
        }
      }
    }
    const format = formatBits(mask)
    const f = (i: number) => ((format >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) grid[i]![8] = f(i)
    grid[7]![8] = f(6)
    grid[8]![8] = f(7)
    grid[8]![7] = f(8)
    for (let i = 9; i < 15; i++) grid[8]![14 - i] = f(i)
    for (let i = 0; i < 8; i++) grid[8]![size - 1 - i] = f(i)
    for (let i = 8; i < 15; i++) grid[size - 15 + i]![8] = f(i)
    grid[size - 8]![8] = true
    return grid
  }

  let best: QrGrid = place(0)
  let bestScore = penalty(best)
  for (let mask = 1; mask < 8; mask++) {
    const candidate = place(mask)
    const score = penalty(candidate)
    if (score < bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best
}

/**
 * Encodes `text` (as UTF-8 bytes) at error correction level M in the smallest
 * version that fits. Throws when the text is longer than 213 bytes.
 */
export const qrEncode = (text: string): QrGrid => {
  const bytes = utf8(text)
  for (let version = 1; version <= 10; version++) {
    // 4 mode bits + count bits + 8 per byte must fit in the data codewords.
    const needed = 4 + countBits(version) + bytes.length * 8
    if (needed <= dataCodewords(version) * 8) return buildMatrix(buildCodewords(bytes, version), version)
  }
  throw new Error(`qrEncode: ${bytes.length} bytes do not fit in version 10 (limit ${QR_MAX_BYTES})`)
}

/** The dark modules as one SVG path: a one-unit rectangle per horizontal run. */
export const qrPath = (grid: QrGrid) => {
  const parts: Array<string> = []
  grid.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (!row[x]) {
        x++
        continue
      }
      let end = x
      while (end < row.length && row[end]) end++
      parts.push(`M${x} ${y}h${end - x}v1h-${end - x}z`)
      x = end
    }
  })
  return parts.join("")
}
