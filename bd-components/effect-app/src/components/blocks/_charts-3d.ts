// Shared by the 3D chart blocks (activity-terrain, revenue-globe,
// customer-galaxy). No 3D library is installed, so each block draws on a
// Canvas 2D with the small projection math below, and this file holds the
// parts they share:
//
// - `Stage`: owns a canvas. It sizes it, runs the frame loop, eases the view
//   toward a target, and turns pointer, wheel, pinch and keyboard input into
//   turning and zooming. The loop runs only while something moves and the
//   canvas is on screen (IntersectionObserver); once the view settles, no
//   frame is scheduled. `prefers-reduced-motion` snaps the view to its target
//   and stops the auto spin.
// - rotation and perspective math, a color ramp, and `cssColor`, which turns a
//   theme token into a color the canvas can paint with.
// - `ZoomControls`: the three square buttons under each canvas.
import type { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { define, Icon, Minus, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import MaximizeNode from "lucide/dist/esm/icons/maximize.js"

export const MaximizeIcon = define("maximize", MaximizeNode)

// -----------------------------------------------------------------------------
// Math
// -----------------------------------------------------------------------------

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const TAU = Math.PI * 2

/** The shortest signed turn from `from` to `to`, in radians. */
export const angleDelta = (from: number, to: number) => {
  let d = (to - from) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return d
}

/** What the stage eases: a turn about the vertical axis, a tilt, a zoom, and a pan in world units. */
export interface View {
  yaw: number
  pitch: number
  zoom: number
  x: number
  y: number
}

export type Vec3 = readonly [number, number, number]

/** Turns a point about the vertical axis by `yaw`, then tilts it by `pitch`. */
export const rotate = (x: number, y: number, z: number, yaw: number, pitch: number): Vec3 => {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp]
}

export interface Projected {
  /** Screen position in CSS pixels. */
  readonly sx: number
  readonly sy: number
  /** Distance toward the camera: larger is nearer. */
  readonly depth: number
  /** Perspective scale at this point. */
  readonly k: number
}

/**
 * A pinhole camera: the scene is turned and tilted, the camera sits `dist` units
 * in front of the origin, and `unit` pixels make one world unit at zoom 1.
 */
export const makeProjector = (view: View, cx: number, cy: number, unit: number, dist: number) => {
  const scale = unit * view.zoom
  return (x: number, y: number, z: number): Projected => {
    const [rx, ry, rz] = rotate(x - view.x, y, z - view.y, view.yaw, view.pitch)
    const k = dist / Math.max(0.2, dist - rz)
    return { sx: cx + rx * scale * k, sy: cy - ry * scale * k, depth: rz, k: k * view.zoom }
  }
}

/** Rotates only (no pan, no perspective): for normals. */
export const rotateNormal = (n: Vec3, view: View): Vec3 => rotate(n[0], n[1], n[2], view.yaw, view.pitch)

// -----------------------------------------------------------------------------
// Color
// -----------------------------------------------------------------------------

export type RGB = readonly [number, number, number]

export const mixRgb = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

/** Samples a ramp of evenly spaced stops at `t` in `[0, 1]`. */
export const ramp = (stops: ReadonlyArray<RGB>, t: number): RGB => {
  const x = clamp(t, 0, 1) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(x))
  return mixRgb(stops[i]!, stops[i + 1]!, x - i)
}

export const rgba = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`
export const shade = (c: RGB, f: number): RGB => [clamp(c[0] * f, 0, 255), clamp(c[1] * f, 0, 255), clamp(c[2] * f, 0, 255)]

/** Parses `#rrggbb`. */
export const hex = (value: string): RGB => {
  const n = Number.parseInt(value.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** The showcase's data palette, fewer to more: green, cyan, blue, lavender, pink. */
export const HEAT_STOPS: ReadonlyArray<RGB> = [hex("#5dd39a"), hex("#12c8dd"), hex("#6eb6ff"), hex("#a99cff"), hex("#fb8cc6")]
export const HEAT_CSS = HEAT_STOPS.map((c) => rgba(c))

/** Data colors shared by the three blocks (the theme has no token for them). */
export const DATA = {
  blue: hex("#6eb6ff"),
  green: hex("#5dd39a"),
  coral: hex("#ff8f6b"),
  purple: hex("#a99cff"),
  pink: hex("#fb8cc6")
} as const

/**
 * Resolves a theme color (`var(--muted-foreground)`) to a string the canvas
 * accepts. The probe is a detached span, so nothing in the page changes.
 */
export const cssColor = (host: Element, value: string): string => {
  const probe = document.createElement("span")
  probe.style.color = value
  probe.style.display = "none"
  host.appendChild(probe)
  const out = getComputedStyle(probe).color
  probe.remove()
  return out
}

export interface StageColors {
  readonly foreground: string
  readonly muted: string
  readonly border: string
  readonly card: string
  readonly background: string
}

// -----------------------------------------------------------------------------
// Stage
// -----------------------------------------------------------------------------

export interface StageOptions {
  readonly canvas: HTMLCanvasElement
  readonly view: View
  /** Easing rate in 1/s: the view closes `1 - e^-ease` of the gap in a second. Default 7. */
  readonly ease?: number
  readonly pitchRange?: readonly [number, number]
  readonly zoomRange?: readonly [number, number]
  /** Whether a drag turns the scene. Read on every drag. */
  readonly canRotate?: () => boolean
  /** Frames per second at most while the loop runs. Default 60. */
  readonly maxFps?: number
  /** Called once per frame with a cleared, CSS-pixel context. */
  readonly draw: (g: CanvasRenderingContext2D, stage: Stage, now: number, dt: number) => void
  /** Radians per second of auto spin about the vertical axis; 0 stops it. */
  readonly spin?: () => number
  /** True while the block animates something besides the view (flying arcs, a tween). */
  readonly busy?: (now: number) => boolean
  readonly onHover?: (x: number | null, y: number) => void
  readonly onClick?: (x: number, y: number) => void
  /** First chance at a key; return true to say it was handled. */
  readonly onKey?: (event: KeyboardEvent) => boolean
  /** A drag began (`true`) or ended (`false`). */
  readonly onDrag?: (dragging: boolean) => void
}

const REDUCED = "(prefers-reduced-motion: reduce)"

export class Stage {
  readonly canvas: HTMLCanvasElement
  readonly view: View
  readonly target: View
  width = 0
  height = 0
  dpr = 1
  dragging = false
  /** Frames drawn since the stage was made (tests read it to see the loop go quiet). */
  frames = 0
  private readonly g: CanvasRenderingContext2D
  private readonly opts: StageOptions
  private raf = 0
  private last = 0
  private visible = true
  private disposed = false
  private colorsAt = -Infinity
  private cached: StageColors | null = null
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private press: { x: number; y: number; moved: boolean } | null = null
  private pinch = 0
  private readonly cleanups: Array<() => void> = []

  constructor(opts: StageOptions) {
    this.opts = opts
    this.canvas = opts.canvas
    this.view = { ...opts.view }
    this.target = { ...opts.view }
    const g = opts.canvas.getContext("2d")
    if (g === null) throw new Error("Canvas 2D is not available")
    this.g = g
    this.measure()
    this.listen()
  }

  /** True when the person asked for less motion. */
  get reduced() {
    return typeof matchMedia === "function" && matchMedia(REDUCED).matches
  }

  /** Theme colors, resolved from the tokens at most once a second. */
  get colors(): StageColors {
    const now = performance.now()
    if (this.cached === null || now - this.colorsAt > 1000) {
      const c = this.canvas
      this.cached = {
        foreground: cssColor(c, "var(--foreground)"),
        muted: cssColor(c, "var(--muted-foreground)"),
        border: cssColor(c, "var(--border)"),
        card: cssColor(c, "var(--card)"),
        background: cssColor(c, "var(--background)")
      }
      this.colorsAt = now
    }
    return this.cached
  }

  /** Moves the target view; the view eases there (or jumps, when `snap` or reduced motion). */
  go(next: Partial<View>, snap = false) {
    const { pitchRange, zoomRange } = this.opts
    Object.assign(this.target, next)
    if (pitchRange) this.target.pitch = clamp(this.target.pitch, pitchRange[0], pitchRange[1])
    if (zoomRange) this.target.zoom = clamp(this.target.zoom, zoomRange[0], zoomRange[1])
    if (snap) Object.assign(this.view, this.target)
    this.requestDraw()
  }

  zoomBy(factor: number) {
    this.go({ zoom: this.target.zoom * factor })
  }

  turnBy(dyaw: number, dpitch: number) {
    this.go({ yaw: this.target.yaw + dyaw, pitch: this.target.pitch + dpitch })
  }

  /** Schedules a frame unless one is queued, the canvas is off screen, or the stage is gone. */
  requestDraw() {
    if (this.raf !== 0 || this.disposed || !this.visible) return
    this.setLoop("running")
    this.raf = requestAnimationFrame(this.frame)
  }

  /** `data-loop` says whether frames are being scheduled and `data-frames` how many were drawn: a test reads them to see the loop go quiet. */
  private setLoop(state: "running" | "idle") {
    if (this.canvas.dataset.loop === state) return
    this.canvas.dataset.loop = state
    if (state === "idle") this.canvas.dataset.frames = String(this.frames)
  }

  dispose() {
    this.disposed = true
    this.setLoop("idle")
    if (this.raf !== 0) cancelAnimationFrame(this.raf)
    this.raf = 0
    for (const fn of this.cleanups.splice(0)) fn()
  }

  private measure() {
    const c = this.canvas
    const rect = c.getBoundingClientRect()
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    this.width = Math.max(1, Math.round(rect.width))
    this.height = Math.max(1, Math.round(rect.height))
    c.width = Math.round(this.width * this.dpr)
    c.height = Math.round(this.height * this.dpr)
  }

  private readonly frame = (now: number) => {
    this.raf = 0
    if (this.disposed || !this.visible) return
    const minGap = 1000 / (this.opts.maxFps ?? 60) - 1
    if (this.last !== 0 && now - this.last < minGap) {
      this.requestDraw()
      return
    }
    const dt = this.last === 0 ? 1 / 60 : Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const reduced = this.reduced
    const spin = reduced ? 0 : (this.opts.spin?.() ?? 0)
    let moving = false
    if (spin !== 0 && !this.dragging) {
      this.view.yaw += spin * dt
      this.target.yaw += spin * dt
      moving = true
    }
    const ease = this.opts.ease ?? 7
    const rate = 1 - Math.exp(-ease * dt)
    for (const key of ["yaw", "pitch", "zoom", "x", "y"] as const) {
      const gap = this.target[key] - this.view[key]
      const eps = key === "zoom" ? 0.0008 : key === "x" || key === "y" ? 0.002 : 0.0004
      if (Math.abs(gap) <= eps || reduced) this.view[key] = this.target[key]
      else {
        this.view[key] += gap * rate
        moving = true
      }
    }
    const g = this.g
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    g.clearRect(0, 0, this.width, this.height)
    this.opts.draw(g, this, now, dt)
    this.frames++
    if (moving || this.dragging || (this.opts.busy?.(now) ?? false)) this.requestDraw()
    else {
      this.last = 0
      this.setLoop("idle")
    }
  }

  private local(event: PointerEvent | WheelEvent) {
    const rect = this.canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  private listen() {
    const c = this.canvas
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
      c.addEventListener(type, fn as EventListener, options)
      this.cleanups.push(() => c.removeEventListener(type, fn as EventListener, options))
    }
    const canRotate = () => this.opts.canRotate?.() ?? true

    on("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return
      const p = this.local(e)
      this.pointers.set(e.pointerId, p)
      c.setPointerCapture(e.pointerId)
      c.focus({ preventScroll: true })
      if (this.pointers.size === 1) this.press = { x: p.x, y: p.y, moved: false }
      else {
        const [a, b] = [...this.pointers.values()]
        this.pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y)
        if (this.press) this.press.moved = true
      }
    })
    on("pointermove", (e) => {
      const p = this.local(e)
      const prev = this.pointers.get(e.pointerId)
      if (prev === undefined) {
        this.opts.onHover?.(p.x, p.y)
        return
      }
      this.pointers.set(e.pointerId, p)
      if (this.pointers.size >= 2) {
        const [a, b] = [...this.pointers.values()]
        const d = Math.hypot(a!.x - b!.x, a!.y - b!.y)
        if (this.pinch > 0 && d > 0) {
          const next = clamp(this.view.zoom * (d / this.pinch), this.opts.zoomRange?.[0] ?? 0.2, this.opts.zoomRange?.[1] ?? 12)
          this.target.zoom = next
          this.view.zoom = next
          this.requestDraw()
        }
        this.pinch = d
        return
      }
      const press = this.press
      if (press === null) return
      if (!press.moved && Math.hypot(p.x - press.x, p.y - press.y) > 4) {
        press.moved = true
        if (canRotate()) {
          this.dragging = true
          this.opts.onDrag?.(true)
        }
      }
      if (press.moved && this.dragging) {
        const range = this.opts.pitchRange
        this.view.yaw += (p.x - prev.x) * 0.008
        this.view.pitch = clamp(this.view.pitch + (p.y - prev.y) * 0.006, range?.[0] ?? -1.4, range?.[1] ?? 1.5)
        this.target.yaw = this.view.yaw
        this.target.pitch = this.view.pitch
        this.requestDraw()
      }
    })
    const release = (e: PointerEvent, cancelled: boolean) => {
      if (!this.pointers.delete(e.pointerId)) return
      if (this.pointers.size === 0) {
        const press = this.press
        this.press = null
        if (this.dragging) {
          this.dragging = false
          this.opts.onDrag?.(false)
          this.requestDraw()
        } else if (press !== null && !press.moved && !cancelled) {
          this.opts.onClick?.(press.x, press.y)
        }
      }
      this.pinch = 0
    }
    on("pointerup", (e) => release(e, false))
    on("pointercancel", (e) => release(e, true))
    on("pointerleave", (e) => {
      if (!this.pointers.has(e.pointerId)) this.opts.onHover?.(null, 0)
    })
    on(
      "wheel",
      (e) => {
        // Plain wheel scrolls the page; a focused canvas or a pinch (ctrl) zooms.
        if (!(e.ctrlKey || e.metaKey || document.activeElement === c)) return
        e.preventDefault()
        this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)))
      },
      { passive: false }
    )
    on("keydown", (e) => {
      if (this.opts.onKey?.(e)) {
        e.preventDefault()
        return
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return
      let handled = true
      if (e.key === "+" || e.key === "=") this.zoomBy(1.25)
      else if (e.key === "-" || e.key === "_") this.zoomBy(1 / 1.25)
      else if (e.shiftKey && canRotate() && e.key === "ArrowLeft") this.turnBy(-0.14, 0)
      else if (e.shiftKey && canRotate() && e.key === "ArrowRight") this.turnBy(0.14, 0)
      else if (e.shiftKey && canRotate() && e.key === "ArrowUp") this.turnBy(0, -0.1)
      else if (e.shiftKey && canRotate() && e.key === "ArrowDown") this.turnBy(0, 0.1)
      else handled = false
      if (handled) e.preventDefault()
    })

    const ro = new ResizeObserver(() => {
      this.measure()
      this.requestDraw()
    })
    ro.observe(c)
    this.cleanups.push(() => ro.disconnect())
    const io = new IntersectionObserver((entries) => {
      const seen = entries.some((entry) => entry.isIntersecting)
      if (seen === this.visible) return
      this.visible = seen
      if (seen) {
        this.last = 0
        this.requestDraw()
      } else {
        if (this.raf !== 0) cancelAnimationFrame(this.raf)
        this.raf = 0
        this.setLoop("idle")
      }
    })
    io.observe(c)
    this.cleanups.push(() => io.disconnect())
    const mq = matchMedia(REDUCED)
    const onMotion = () => this.requestDraw()
    mq.addEventListener("change", onMotion)
    this.cleanups.push(() => mq.removeEventListener("change", onMotion))
  }
}

/** Point in polygon by ray casting. */
export const inPolygon = (x: number, y: number, pts: ReadonlyArray<readonly [number, number]>) => {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!
    const [xj, yj] = pts[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

// -----------------------------------------------------------------------------
// Controls
// -----------------------------------------------------------------------------

export interface ZoomControlsOptions<M> {
  readonly zoomOut: M
  readonly zoomIn: M
  readonly fit: M
  /** The label of the third button: `Show the whole week`, `Show every account`. */
  readonly fitLabel: string
  readonly className?: string | undefined
}

/** Zoom out, zoom in and fit-to-view: three square buttons. */
export const ZoomControls = <M>(h: Html.H<M>, o: ZoomControlsOptions<M>) => {
  const square = (key: string, label: string, message: M, icon: Parameters<typeof Icon>[1]) =>
    Button(h, { variant: "outline", size: "icon" })
      .key(key)
      .class("size-9 rounded-lg bg-card")
      .attr("type", "button")
      .attr("aria-label", label)
      .on("click", message as never)
      .children(Icon(h, icon, { className: "size-4" }))
  return h.div
    .attr("class", cn("flex items-center gap-1.5", o.className))
    .attr("role", "group")
    .attr("aria-label", "View")
    .children(
      square("zoom-out", "Zoom out", o.zoomOut, Minus),
      square("zoom-in", "Zoom in", o.zoomIn, Plus),
      square("fit", o.fitLabel, o.fit, MaximizeIcon)
    )
}

/** The canvas element every 3D block draws on: focusable, with the keys spelled out for screen readers. */
export const StageCanvas = <M>(h: Html.H<M>, o: { readonly label: string; readonly className?: string | undefined }) =>
  h.canvas
    .attr(
      "class",
      cn(
        "block size-full touch-none select-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/70",
        o.className
      )
    )
    .attr("role", "application")
    .attr("tabindex", "0")
    .attr("aria-label", o.label)

/** Words for the figures the blocks announce. */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`
