// Sample data for the revenue globe: coarse continent outlines (longitude, latitude),
// 22 cities, and the day's payments. The outlines are hand-drawn and rough on
// purpose: the globe shows them as dots. No imports, so a script can load this
// file on its own.

type Pt = readonly [number, number]

const rng = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// -----------------------------------------------------------------------------
// Land
// -----------------------------------------------------------------------------

const LAND: ReadonlyArray<ReadonlyArray<Pt>> = [
  // North and Central America
  [[-168, 65.5], [-166, 68.5], [-156, 71.3], [-141, 69.7], [-128, 70.2], [-115, 68.5], [-105, 68], [-96, 68.5], [-94, 71], [-90, 68.5], [-94, 61], [-92, 57], [-87, 55.5], [-82, 52.8], [-79.5, 51.5], [-78.5, 55], [-77, 58], [-78, 62], [-73, 62.3], [-70, 60.5], [-65, 60.3], [-61, 56], [-57, 52.5], [-56, 51.5], [-60, 50.2], [-66, 50], [-64.5, 48.5], [-65, 47], [-61, 45.7], [-66, 44.5], [-70, 43.7], [-70, 41.7], [-74, 40.5], [-76, 37.5], [-75.5, 35.2], [-78, 33.8], [-81, 31.5], [-80, 27], [-80, 25.2], [-82, 26.5], [-83, 29.5], [-85, 29.7], [-89, 30.2], [-91, 29.2], [-94, 29.6], [-97, 27.8], [-97.5, 25], [-97.5, 22], [-96, 19], [-94.5, 18.2], [-91, 18.5], [-90.5, 21], [-87, 21.5], [-87.5, 18.5], [-88.5, 16], [-84, 15.8], [-83.3, 12], [-83.7, 10.8], [-82, 9], [-79.5, 9.5], [-77.5, 8.5], [-78, 7.3], [-80, 7.3], [-83, 8.3], [-85.7, 10], [-87, 12.8], [-91, 13.8], [-94, 16], [-97, 15.8], [-101, 17.5], [-105.5, 20], [-105.5, 23], [-108, 25], [-111, 28], [-114.8, 31.8], [-117, 32.5], [-118.5, 34], [-121, 35], [-122.5, 37.5], [-124, 40.3], [-124.5, 43], [-124, 46.5], [-124.7, 48.4], [-123, 49], [-126, 50.5], [-130, 54], [-133, 57], [-137, 58.5], [-140, 59.8], [-146, 60.5], [-150, 59.5], [-152, 58], [-157, 57], [-162, 55], [-162, 58.5], [-166, 61.5], [-165, 63]],
  [[-114.8, 32], [-117, 32.5], [-116, 30], [-114, 27.5], [-112, 25], [-110, 23], [-109.5, 23], [-111, 25.5], [-113.5, 28], [-115, 30.5]],
  // Greenland, Canadian islands, Iceland
  [[-73, 78], [-60, 82], [-30, 83.5], [-20, 81], [-18, 76], [-22, 70], [-32, 68], [-41, 63.5], [-45, 60], [-50, 62], [-53, 67], [-56, 71], [-68, 76]],
  [[-80, 73.5], [-72, 71.5], [-68, 70], [-62, 67], [-65, 63], [-72, 63.5], [-78, 64.5], [-74, 68.5], [-85, 70.5]],
  [[-90, 76.5], [-75, 78.5], [-62, 82], [-80, 83], [-92, 81]],
  [[-117, 70.5], [-105, 69.5], [-101, 72.5], [-110, 73.5], [-118, 72.5]],
  [[-59, 47.7], [-55, 46.8], [-52.7, 47.5], [-53.5, 49.5], [-56, 51.5], [-58.5, 49]],
  [[-24, 65.5], [-22, 66.5], [-16, 66.4], [-14, 65], [-18, 63.4], [-22.5, 63.8]],
  // Caribbean
  [[-85, 22], [-82, 23.2], [-78, 22.5], [-74.2, 20.2], [-77, 19.8], [-80, 21.5]],
  [[-74.4, 18.5], [-72, 19.8], [-69, 19.3], [-68.5, 18.4], [-71, 17.8]],
  // South America
  [[-77.3, 8.5], [-72, 12], [-67, 10.7], [-62, 10.5], [-60, 8.5], [-57, 6], [-52, 5], [-50, 1.5], [-48, -1], [-44, -2.5], [-39, -3.5], [-35, -5.5], [-35, -9], [-38.5, -13.5], [-39.2, -17.8], [-41, -22], [-45, -23.5], [-48.5, -26], [-48.5, -28.5], [-52.5, -33], [-54, -34.8], [-57.5, -35], [-57, -38], [-62, -39], [-65, -41], [-65, -44], [-67.5, -46.5], [-66, -48], [-69, -51], [-68.5, -52.5], [-71, -54], [-74, -52], [-75, -48], [-74, -43], [-73.5, -37], [-71.5, -30], [-70.5, -23], [-70.2, -18.5], [-75, -14.5], [-79, -8], [-81, -5], [-80, -2.5], [-80, 0.5], [-78.5, 2.5], [-77.5, 6.5]],
  // Europe and Asia
  [[-9, 43.2], [-8, 44], [-2, 43.5], [-1.5, 46], [-4.5, 48], [-1.5, 48.7], [1.5, 50], [4, 51.5], [7, 53.5], [8.5, 55], [8, 57], [10.5, 57.6], [10.5, 55], [12, 54.2], [14, 54], [18, 54.8], [21, 55], [21.2, 57], [24, 57.3], [24, 59.4], [28, 59.8], [30, 60], [23, 60], [21.5, 61], [21.5, 63], [25, 65], [22, 65.8], [17.5, 62.5], [18.5, 60], [16.5, 57], [14, 55.5], [12.5, 56.3], [11, 59], [8, 58.2], [5.5, 59.5], [5, 62], [10, 64.5], [14, 67.5], [19, 70], [26, 71], [31, 70.3], [33, 69.4], [41, 67], [35, 66.5], [35, 64.5], [40, 64.5], [44, 66.2], [44, 68.5], [53, 68.5], [60, 69], [68, 69], [66, 71], [73, 72.5], [80, 73], [87, 75], [100, 77], [105, 77.5], [112, 76], [113, 73.5], [128, 72], [140, 72.5], [150, 71.5], [160, 70], [170, 70], [180, 69], [180, 65], [178, 64.5], [172, 64.3], [170, 60], [164, 60], [163, 58], [162, 56], [156, 51], [156, 57], [160, 61.5], [155, 59.5], [143, 59], [137, 55], [141, 53], [140, 48.5], [135, 43.5], [131, 42.5], [129.5, 41], [128, 39.5], [129.5, 36], [129, 35], [126.5, 34.5], [126.5, 37], [125, 38], [125, 39.7], [122, 39], [121, 40.7], [118, 39], [119, 37.2], [122.5, 37], [120.5, 36], [119, 34.5], [121.5, 32], [122, 30], [121.8, 28], [119.5, 25.5], [116.5, 23], [113, 22], [110.5, 21], [108, 21.5], [106.5, 20], [105.8, 18.5], [108, 16], [109.3, 13], [109, 11.5], [106.5, 9.5], [105, 8.7], [104.8, 10.5], [102.5, 12], [100.5, 13.5], [100, 10.5], [100.3, 8], [101.5, 6.5], [103.5, 4.5], [103.5, 1.5], [101, 3], [100.3, 6], [98.3, 8], [98.5, 12], [97.7, 16.5], [94.5, 16], [94, 19], [92, 21], [90, 22], [87, 21.5], [86.5, 20], [84.5, 18], [82, 16.5], [80.2, 15], [80, 13], [79.8, 10.3], [78.2, 8.5], [77.5, 8.1], [76.2, 10], [75, 12.5], [73.5, 16], [72.8, 19.2], [72.8, 21], [70.5, 21], [69, 22.3], [67, 24.7], [64, 25.3], [61.5, 25], [58, 25.5], [56.5, 27], [54, 26.7], [51.5, 27.8], [50, 30], [48.5, 30], [48, 29.5], [49.5, 27], [50.2, 26], [50.8, 24.8], [51.6, 24.2], [54, 24.1], [56, 26], [56.5, 24.5], [58.7, 23.5], [59.8, 22.5], [57.5, 19], [55.5, 17], [52.2, 16], [49, 14.2], [45, 12.8], [43.3, 12.7], [42.8, 15], [42.5, 17], [39.5, 21], [37.5, 24.5], [35.5, 28], [34.8, 29.5], [34.2, 31.3], [35, 33], [36, 35.8], [36, 36.8], [34, 36.2], [30, 36.2], [27.5, 37], [26.5, 38.5], [26, 40], [26.5, 40.5], [24, 40.8], [23, 40.2], [22.8, 38.5], [22.5, 36.5], [21.5, 37], [21, 38.5], [19.8, 40.5], [19.5, 41.8], [18.5, 42.5], [16, 43.5], [14, 45.2], [13.7, 45.7], [12.4, 45.3], [12.3, 44.2], [13.6, 43.6], [14.5, 42], [16, 41.9], [18.5, 40.2], [17, 39.5], [16.5, 38.9], [16, 38], [15.7, 37.9], [15.7, 39.5], [14.8, 40.3], [12.3, 41.5], [10.5, 42.9], [9.5, 44.2], [7.5, 43.7], [6, 43.1], [3.2, 43.3], [3, 42], [0, 40], [0, 38.7], [-2, 36.8], [-5.5, 36], [-9, 37]],
  // Africa and Madagascar
  [[-17, 21], [-16, 25], [-13, 28], [-10, 30], [-9.6, 32.5], [-6.5, 35], [-2, 35.2], [3, 36.8], [10, 37.3], [11, 35.3], [10, 33.5], [15, 32.3], [20, 32.2], [20, 31], [24, 32], [29, 31], [32, 31.3], [34, 31.2], [32.8, 29.8], [34, 27.5], [33.5, 27], [35.5, 23.5], [37.2, 21], [38.5, 18], [40, 15.5], [43, 12.7], [44, 10.5], [51.2, 11.8], [51, 10.4], [48, 5], [44, 1], [41.5, -2], [39.5, -5], [39, -8], [40.5, -11], [40.5, -15], [37, -17.5], [35, -20], [35.5, -24], [33, -26], [32.8, -28.5], [31, -30], [28, -33], [25, -34], [20, -34.8], [18.3, -34], [17.5, -30.5], [15, -26.5], [14.5, -22.5], [12, -17.5], [13.5, -11.5], [13, -9], [12.2, -6], [9, -1], [9.5, 3.5], [8.5, 4.5], [6, 4.3], [4.5, 6.3], [1.5, 6], [-1.5, 5], [-4, 5.2], [-7.5, 4.4], [-9.5, 6.5], [-13, 8.5], [-15, 11], [-16.7, 13.5], [-17.5, 14.7], [-16.5, 19]],
  [[44, -25], [47, -25], [49, -22], [50.5, -15.5], [49.5, -12], [47, -15], [44, -17], [43.5, -21]],
  // Britain, Ireland
  [[-5.7, 50], [1.5, 51], [1.7, 52.8], [0, 53.5], [-2, 55.8], [-2, 57.5], [-3.5, 58.6], [-5, 58.6], [-6, 57], [-5.2, 55], [-3, 54.8], [-3, 53.5], [-4.5, 53.3], [-5, 51.8]],
  [[-10, 51.7], [-6, 52], [-6, 54.2], [-8, 55.2], [-10, 54]],
  // Japan, Sri Lanka, the Philippines
  [[130.9, 34], [135, 34], [136.8, 34.3], [140, 35], [141, 38], [141.5, 41], [140, 40.5], [139.5, 38], [137, 37], [135, 35.7], [132, 35.5]],
  [[140, 42], [141.5, 43.3], [145.5, 43.3], [143, 42], [141, 41.8]],
  [[129.8, 33], [131.5, 34], [131.8, 32], [130.5, 31]],
  [[79.8, 9.5], [81.8, 7.5], [81, 6], [80, 6]],
  [[120, 18.5], [122, 18.4], [122.5, 16], [121.5, 14], [124, 13], [121, 13.5], [120, 15]],
  [[122, 7], [125.5, 9.5], [126.5, 7], [125.5, 6], [123, 7]],
  // Indonesia and New Guinea
  [[95.3, 5.5], [98, 4], [103.5, 0], [106, -3], [105.8, -5.8], [101, -3], [98, 1], [95.5, 3.5]],
  [[105.5, -6.8], [108, -6.3], [111, -6.5], [114.5, -7.8], [110, -8.2], [106, -7.5]],
  [[109, 1.5], [111, 1.8], [113, 3.2], [115, 5], [117, 7], [119, 5], [117.5, 1], [116, -3.8], [114, -4], [110.5, -3], [110, -1.5], [109, 0]],
  [[119.5, -5], [120.5, -2.5], [119.8, 0.5], [121, 1.3], [125, 1.5], [123, 0], [121.5, -1], [122.8, -4.5], [121, -3], [120.3, -5.5]],
  [[131, -1], [135, -3.2], [138, -1.7], [141, -2.6], [145, -4.5], [147.5, -6], [150.5, -10.5], [147, -10], [143.5, -8.5], [141, -9.2], [138, -8.2], [136, -4.5], [133, -4], [132, -2.5]],
  // Australia, Tasmania, New Zealand
  [[113.5, -22], [114, -26], [115, -34], [118, -35], [123, -34], [129, -31.5], [131.5, -31.5], [135, -34.5], [138, -35.5], [139.5, -37], [144, -38.3], [147, -38.5], [150, -37.3], [151, -33.5], [153.5, -28.5], [153, -25], [150, -22.5], [146, -19], [145.3, -15], [143.5, -14], [142.5, -10.7], [141.5, -13], [141, -17], [139, -17.5], [136.5, -15.5], [136, -12], [132, -11.5], [130, -12.5], [128, -15], [125, -14.5], [122.5, -17.5], [120, -19.5], [116, -20.7]],
  [[144.7, -40.8], [148.3, -40.9], [148, -43], [146, -43.6]],
  [[172.7, -34.4], [175, -36.5], [178.5, -37.7], [177, -39.5], [175, -41.5], [174.5, -39.5], [173.5, -35.5]],
  [[172.7, -40.5], [174.3, -41.7], [173, -43.7], [171, -44.5], [168, -46.5], [166.5, -46], [168, -44], [170.5, -42.5]]
]

/** Inland water cut out of the land: Hudson Bay, the Black Sea, the Caspian Sea. */
const WATER: ReadonlyArray<ReadonlyArray<Pt>> = [
  [[-94, 60], [-91, 57], [-86, 55.5], [-82, 53], [-79.5, 52.2], [-78, 55], [-77, 59], [-78, 62], [-82, 63.5], [-87, 64], [-91, 63], [-94, 61]],
  [[28, 41.5], [28.5, 43], [30, 45.3], [33, 46], [35, 45], [37.5, 47], [39.5, 47], [38, 44.5], [41.5, 42], [41.5, 41.2], [36, 41.7], [33, 42], [31, 41.2], [29, 41.2]],
  [[47, 45], [49.5, 46.5], [53, 45], [53.5, 42], [54, 40.5], [53, 37], [50.5, 37], [49, 38], [49.5, 40.5], [47.5, 43]]
]

const inside = (lon: number, lat: number, poly: ReadonlyArray<Pt>) => {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!
    const [xj, yj] = poly[j]!
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

interface Boxed {
  readonly poly: ReadonlyArray<Pt>
  readonly box: readonly [number, number, number, number]
}

const boxed = (polys: ReadonlyArray<ReadonlyArray<Pt>>): ReadonlyArray<Boxed> =>
  polys.map((poly) => ({
    poly,
    box: [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))] as const
  }))

const LAND_BOXED = boxed(LAND)
const WATER_BOXED = boxed(WATER)

const within = (b: Boxed, lon: number, lat: number) => lon >= b.box[0] && lon <= b.box[1] && lat >= b.box[2] && lat <= b.box[3] && inside(lon, lat, b.poly)

export const isLand = (lon: number, lat: number) => {
  if (lat < -68) return true
  if (!LAND_BOXED.some((b) => within(b, lon, lat))) return false
  return !WATER_BOXED.some((b) => within(b, lon, lat))
}

/** Unit vectors (x, y, z) of land dots on an even grid, `step` degrees of latitude apart; `y` is up, `z` faces lon 0. */
export const landDots = (step: number): Float32Array => {
  const out: number[] = []
  for (let lat = -88 + step / 2; lat < 90; lat += step) {
    const cos = Math.cos((lat * Math.PI) / 180)
    const count = Math.max(1, Math.round(360 / (step / Math.max(cos, 0.05))))
    for (let k = 0; k < count; k++) {
      const lon = -180 + ((k + 0.5) * 360) / count
      if (lat < -68 && (k + Math.round(lat / step)) % 2 !== 0) continue
      if (!isLand(lon, lat)) continue
      const la = (lat * Math.PI) / 180
      const lo = (lon * Math.PI) / 180
      out.push(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo))
    }
  }
  return Float32Array.from(out)
}

/** A point on the unit sphere. */
export const unit = (lon: number, lat: number): readonly [number, number, number] => {
  const la = (lat * Math.PI) / 180
  const lo = (lon * Math.PI) / 180
  return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]
}

// -----------------------------------------------------------------------------
// Cities and payments
// -----------------------------------------------------------------------------

export type RegionId = "europe" | "americas" | "mea" | "asia" | "oceania"

export const REGIONS: Record<RegionId, { readonly label: string; readonly color: string }> = {
  europe: { label: "Europe", color: "#6eb6ff" },
  americas: { label: "The Americas", color: "#5dd39a" },
  mea: { label: "Middle East and Africa", color: "#ff8f6b" },
  asia: { label: "Asia", color: "#a99cff" },
  oceania: { label: "Oceania", color: "#fb8cc6" }
}

export interface City {
  readonly name: string
  readonly lon: number
  readonly lat: number
  /** Hours ahead of the head office clock. */
  readonly offset: number
  readonly region: RegionId
  /** Revenue and payment count by 16:41. */
  readonly total: number
  readonly count: number
}

export interface Payment {
  readonly city: number
  /** Minutes since 00:00 on the head office clock. */
  readonly at: number
  readonly amount: number
}

/** The head office is in a made-up town in southern England. */
export const HEAD_OFFICE = { name: "Larkfield", lon: -1.1, lat: 51.15 }

/** The page's "now": 16:41. */
export const NOW = 16 * 60 + 41

export const cities: ReadonlyArray<City> = [
  { name: "London", lon: -0.13, lat: 51.5, offset: 0, region: "europe", total: 3585, count: 38 },
  { name: "Manchester", lon: -2.24, lat: 53.48, offset: 0, region: "europe", total: 2470, count: 26 },
  { name: "Dubai", lon: 55.3, lat: 25.2, offset: 4, region: "mea", total: 2465, count: 26 },
  { name: "Singapore", lon: 103.8, lat: 1.35, offset: 8, region: "asia", total: 2285, count: 24 },
  { name: "Madrid", lon: -3.7, lat: 40.4, offset: 1, region: "europe", total: 2220, count: 24 },
  { name: "Mumbai", lon: 72.9, lat: 19.1, offset: 5.5, region: "asia", total: 2185, count: 23 },
  { name: "Dublin", lon: -6.26, lat: 53.35, offset: 0, region: "europe", total: 1200, count: 13 },
  { name: "Paris", lon: 2.35, lat: 48.86, offset: 1, region: "europe", total: 1500, count: 16 },
  { name: "Berlin", lon: 13.4, lat: 52.5, offset: 1, region: "europe", total: 1500, count: 16 },
  { name: "Hong Kong", lon: 114.2, lat: 22.3, offset: 8, region: "asia", total: 1300, count: 14 },
  { name: "Tokyo", lon: 139.7, lat: 35.7, offset: 9, region: "asia", total: 1200, count: 13 },
  { name: "Seoul", lon: 127, lat: 37.5, offset: 9, region: "asia", total: 1190, count: 13 },
  { name: "Sydney", lon: 151.2, lat: -33.9, offset: 11, region: "oceania", total: 1000, count: 11 },
  { name: "Auckland", lon: 174.8, lat: -36.85, offset: 13, region: "oceania", total: 640, count: 7 },
  { name: "Toronto", lon: -79.4, lat: 43.7, offset: -5, region: "americas", total: 1250, count: 13 },
  { name: "New York", lon: -74, lat: 40.7, offset: -5, region: "americas", total: 1500, count: 16 },
  { name: "Chicago", lon: -87.6, lat: 41.9, offset: -6, region: "americas", total: 1130, count: 12 },
  { name: "Los Angeles", lon: -118.2, lat: 34.05, offset: -8, region: "americas", total: 960, count: 10 },
  { name: "Mexico City", lon: -99.1, lat: 19.4, offset: -6, region: "americas", total: 780, count: 8 },
  { name: "Sao Paulo", lon: -46.6, lat: -23.5, offset: -3, region: "americas", total: 1050, count: 11 },
  { name: "Johannesburg", lon: 28, lat: -26.2, offset: 2, region: "mea", total: 1010, count: 11 },
  { name: "Lagos", lon: 3.4, lat: 6.5, offset: 1, region: "mea", total: 1045, count: 12 }
]

/** Splits `total` into `n` whole-dollar amounts of at least $20, spread by a seeded weight. */
const split = (total: number, n: number, next: () => number): number[] => {
  const weights = Array.from({ length: n }, () => 0.45 + next() * 1.1)
  const sum = weights.reduce((a, b) => a + b, 0)
  const spare = total - 20 * n
  const out = weights.map((w) => 20 + Math.floor((w / sum) * spare))
  let left = total - out.reduce((a, b) => a + b, 0)
  for (let i = 0; left > 0; i = (i + 1) % n, left--) out[i]!++
  return out
}

/**
 * Every payment up to 16:41, oldest first. A city's payments fall in its working
 * day (07:00 to 21:00 local, a lunch dip in the middle) and add up to its total.
 */
export const payments: ReadonlyArray<Payment> = (() => {
  const out: Payment[] = []
  cities.forEach((city, ci) => {
    const next = rng(1000 + ci * 37)
    const open = 7 * 60 - city.offset * 60
    const close = 21 * 60 - city.offset * 60
    const times = (n: number, from: number, to: number) => {
      const list: number[] = []
      for (let k = 0; k < n; k++) {
        // Two humps: the morning and the afternoon.
        const hump = next() < 0.5 ? 0.3 : 0.72
        const u = Math.min(0.999, Math.max(0, hump + (next() + next() - 1) * 0.28))
        list.push(Math.round(from + u * (to - from)))
      }
      return list.sort((a, b) => a - b)
    }
    const window = (from: number, to: number) => [Math.max(0, from), Math.min(NOW, to)] as const
    if (city.name === "Dubai") {
      // $900 from 9 payments by 07:18 (11:18 there), the rest by 16:41.
      const [a, b] = window(open, 7 * 60 + 18)
      const first = split(900, 9, next)
      times(9, a, b).forEach((at, k) => out.push({ city: ci, at, amount: first[k]! }))
      const [c, d] = window(7 * 60 + 19, close)
      const rest = split(city.total - 900, city.count - 9, next)
      times(city.count - 9, c, d).forEach((at, k) => out.push({ city: ci, at, amount: rest[k]! }))
      return
    }
    const [a, b] = window(open, close)
    const amounts = split(city.total, city.count, next)
    times(city.count, a, b).forEach((at, k) => out.push({ city: ci, at, amount: amounts[k]! }))
  })
  return out.sort((x, y) => x.at - y.at)
})()

export interface Tally {
  readonly revenue: number
  readonly count: number
  readonly byCity: ReadonlyArray<{ readonly revenue: number; readonly count: number }>
}

/** Revenue and payments up to and including minute `t`. */
export const tally = (t: number): Tally => {
  const byCity = cities.map(() => ({ revenue: 0, count: 0 }))
  let revenue = 0
  let count = 0
  for (const p of payments) {
    if (p.at > t) break
    byCity[p.city]!.revenue += p.amount
    byCity[p.city]!.count++
    revenue += p.amount
    count++
  }
  return { revenue, count, byCity }
}

/** Revenue by hour of the head office day up to minute `t`, and the region that sent most in each hour. */
export const hourly = (t: number) => {
  const sums = Array.from({ length: 24 }, () => 0)
  const regions = Array.from({ length: 24 }, () => ({}) as Record<string, number>)
  for (const p of payments) {
    if (p.at > t) break
    const hr = Math.min(23, Math.floor(p.at / 60))
    sums[hr]! += p.amount
    const r = cities[p.city]!.region
    regions[hr]![r] = (regions[hr]![r] ?? 0) + p.amount
  }
  const lead = regions.map((map) => {
    let best: RegionId = "europe"
    let top = -1
    for (const [r, v] of Object.entries(map)) if (v > top) (best = r as RegionId), (top = v)
    return best
  })
  return { sums, lead }
}

export const clock = (minutes: number) => {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
}
