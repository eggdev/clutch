import { animate, motionValue, type AnimationPlaybackControls } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { behavior, clamp, freeze, topLayerStyle } from "./_motion-overlay"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const HOME = { type: "spring", stiffness: 150, damping: 27, mass: 1 } as const
const VEIL = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const EASE = [0.23, 1, 0.32, 1] as const
const EXIT = { duration: 0.2, ease: [0.4, 0, 1, 1] } as const
const GLYPH = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const

const TOGGLE = 2.5
const KEY_ZOOM = 1.6
const KEY_PAN = 56
const WHEEL_RATE = 140
const SLOP = 8
const NEAR_HOME = 1.02
const SNAP_HOME = 1.05
const CELLS = 8

const CHROME_BUTTON =
  "grid size-8 place-items-center rounded-md border border-border bg-card text-muted-foreground outline-none transition-[border-color,color,box-shadow] duration-fast hover:border-foreground/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"

const LightboxMessage = UiSchema.TaggedEnum({
  Mark: { step: Schema.Number },
  Settle: { settled: Schema.Number },
  Dismiss: {},
  Shown: {},
  Exited: {}
})

export const LightboxEvents = UiSchema.TaggedEnum({
  Closed: {}
})

interface Landing {
  readonly dx: number
  readonly dy: number
  readonly s: number
  readonly o: number
  readonly r: number
}

const transformOf = (x: number, y: number, s: number) =>
  x === 0 && y === 0 && s === 1 ? "none" : `translateX(${x}px) translateY(${y}px) scale(${s})`

/**
 * `Stage` and `useLightbox` on the dialog root, whose children are the veil,
 * the frame (holding the content), the chrome and two hidden notes. The
 * motion values drive the image (`x`, `y`, `scale`, corner radius) and its
 * holder (flight to and from the origin); pointer, wheel, key and focus
 * handling follow the original one for one. The mount is the stage's mount,
 * so the scroll lock and the focus return end when the exit has finished.
 */
const StageEffects = behavior(
  "IxLightboxStage",
  {
    present: Schema.Boolean,
    reduced: Schema.Boolean,
    maxScale: Schema.Number,
    origin: Schema.String,
    zoomed: Schema.Boolean
  },
  ({ node: shell, args, send }) => {
    const veil = shell.children[0] as HTMLElement
    const frame = shell.children[1] as HTMLElement
    const holder = frame.firstElementChild as HTMLElement
    const img = holder.firstElementChild as HTMLElement
    const chrome = shell.children[2] as HTMLElement
    const buttons = Array.from(chrome.querySelectorAll("button"))
    const zoomButton = buttons[0]
    const closeButton = buttons[1]

    let current = args
    let last: typeof args | undefined
    const top = () => Math.max(1.1, current.maxScale)

    // --- the motion values, and their paint ---
    const scale = motionValue(1)
    const x = motionValue(0)
    const y = motionValue(0)
    const fx = motionValue(0)
    const fy = motionValue(0)
    const fs = motionValue(1)
    const fo = motionValue(0)
    const fr = motionValue(14)
    const paintImage = () => {
      img.style.transform = transformOf(x.get(), y.get(), scale.get())
    }
    const paintHolder = () => {
      holder.style.transform = transformOf(fx.get(), fy.get(), fs.get())
      holder.style.opacity = `${fo.get()}`
    }
    const paintRadius = () => {
      img.style.borderRadius = `${fr.get()}px`
    }
    const offs = [
      scale.on("change", paintImage),
      x.on("change", paintImage),
      y.on("change", paintImage),
      fx.on("change", paintHolder),
      fy.on("change", paintHolder),
      fs.on("change", paintHolder),
      fo.on("change", paintHolder),
      fr.on("change", paintRadius)
    ]

    // --- useLightbox ---
    let step = 0
    let settled = 0
    let timer: ReturnType<typeof setTimeout> | null = null
    let drag: { id: number; from: { x: number; y: number }; x: number; y: number } | null = null
    let onContent = false

    const toStep = (s: number) => clamp(Math.round(((s - 1) / (top() - 1)) * CELLS), 0, CELLS)
    const mark = (s: number) => {
      const next = toStep(s)
      if (step === next) return
      step = next
      send(LightboxMessage.Mark({ step: next }))
    }
    const settle = (s: number) => {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      const next = toStep(s)
      if (settled === next) return
      settled = next
      send(LightboxMessage.Settle({ settled: next }))
    }
    const settleSoon = (s: number) => {
      if (timer !== null) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        settle(s)
      }, 220)
    }
    const limit = (s: number) => ({
      mx: Math.max(0, ((img as HTMLElement).offsetWidth * s - frame.clientWidth) / 2),
      my: Math.max(0, ((img as HTMLElement).offsetHeight * s - frame.clientHeight) / 2)
    })
    const place = (s: number, nx: number, ny: number) => {
      const { mx, my } = limit(s)
      scale.set(s)
      x.set(clamp(nx, -mx, mx))
      y.set(clamp(ny, -my, my))
      mark(s)
    }
    const glide = (s: number, nx: number, ny: number, spring: object = CELL) => {
      const { mx, my } = limit(s)
      const tx = clamp(nx, -mx, mx)
      const ty = clamp(ny, -my, my)
      if (current.reduced) {
        scale.set(s)
        x.set(tx)
        y.set(ty)
      } else {
        animate(scale, s, spring as never)
        animate(x, tx, spring as never)
        animate(y, ty, spring as never)
      }
      mark(s)
      settle(s)
    }
    const reset = () => glide(1, 0, 0, HOME)
    const zoomAt = (next: number, cx: number, cy: number, animated: boolean) => {
      const r = frame.getBoundingClientRect()
      const px = cx - (r.left + r.width / 2)
      const py = cy - (r.top + r.height / 2)
      const s0 = scale.get()
      const ax = (px - x.get()) / s0
      const ay = (py - y.get()) / s0
      const s = clamp(next, 1, top())
      const nx = px - ax * s
      const ny = py - ay * s
      if (animated) {
        glide(s, nx, ny, s <= 1 ? HOME : CELL)
        return
      }
      place(s, nx, ny)
      settleSoon(s)
    }
    const finish = () => {
      const s0 = scale.get()
      if (s0 < SNAP_HOME) reset()
      else settle(s0)
    }
    const toggleZoom = () => {
      if (current.zoomed) {
        reset()
        return
      }
      const r = frame.getBoundingClientRect()
      zoomAt(Math.min(TOGGLE, top()), r.left + r.width / 2, r.top + r.height / 2, true)
    }

    // --- pointer, double click, wheel on the frame ---
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return
      onContent = e.target instanceof Node && img.contains(e.target)
      frame.setPointerCapture?.(e.pointerId)
      drag = { id: e.pointerId, from: { x: e.clientX, y: e.clientY }, x: x.get(), y: y.get() }
    }
    const onPointerMove = (e: PointerEvent) => {
      const held = drag
      if (!held || held.id !== e.pointerId) return
      if (scale.get() <= 1) return
      place(scale.get(), held.x + (e.clientX - held.from.x), held.y + (e.clientY - held.from.y))
    }
    const onPointerUp = (e: PointerEvent) => {
      const held = drag
      if (!held || held.id !== e.pointerId) return
      drag = null
      const moved = Math.hypot(e.clientX - held.from.x, e.clientY - held.from.y)
      if (moved < SLOP && !onContent && scale.get() <= NEAR_HOME) {
        send(LightboxMessage.Dismiss())
        return
      }
      finish()
    }
    const onCancel = (e: PointerEvent) => {
      const held = drag
      if (!held || held.id !== e.pointerId) return
      drag = null
      finish()
    }
    const onDoubleClick = (e: MouseEvent) => {
      zoomAt(scale.get() > SNAP_HOME ? 1 : Math.min(TOGGLE, top()), e.clientX, e.clientY, true)
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomAt(scale.get() * Math.exp(-e.deltaY / WHEEL_RATE), e.clientX, e.clientY, false)
    }
    frame.addEventListener("pointerdown", onPointerDown)
    frame.addEventListener("pointermove", onPointerMove)
    frame.addEventListener("pointerup", onPointerUp)
    frame.addEventListener("pointercancel", onCancel)
    frame.addEventListener("lostpointercapture", onCancel)
    frame.addEventListener("dblclick", onDoubleClick)
    frame.addEventListener("wheel", onWheel, { passive: false })
    const onBlur = () => {
      drag = null
    }
    window.addEventListener("blur", onBlur)

    // --- keys: the shell's (Escape, Tab) first, then the frame's ---
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!current.zoomed) {
          e.preventDefault()
          send(LightboxMessage.Dismiss())
        }
      } else if (e.key === "Tab") {
        const nodes = Array.from(shell.querySelectorAll<HTMLElement>('[data-lightbox-focus="1"]'))
        if (nodes.length === 0) return
        e.preventDefault()
        const here = document.activeElement instanceof HTMLElement ? nodes.indexOf(document.activeElement) : -1
        const next = e.shiftKey
          ? here <= 0
            ? nodes.length - 1
            : here - 1
          : here === -1 || here === nodes.length - 1
          ? 0
          : here + 1
        nodes[next]?.focus()
        return
      }
      if (!(e.target instanceof Node) || !frame.contains(e.target)) return
      const r = frame.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const s0 = scale.get()
      if (e.key === "+" || e.key === "=") {
        e.preventDefault()
        zoomAt(s0 * KEY_ZOOM, cx, cy, true)
        return
      }
      if (e.key === "-" || e.key === "_") {
        e.preventDefault()
        zoomAt(s0 / KEY_ZOOM, cx, cy, true)
        return
      }
      if (e.key === "0") {
        e.preventDefault()
        reset()
        return
      }
      if (e.key === "Escape" && s0 > NEAR_HOME) {
        e.preventDefault()
        e.stopPropagation()
        reset()
        return
      }
      if (s0 > NEAR_HOME && e.key.startsWith("Arrow")) {
        e.preventDefault()
        const dx = e.key === "ArrowLeft" ? KEY_PAN : e.key === "ArrowRight" ? -KEY_PAN : 0
        const dy = e.key === "ArrowUp" ? KEY_PAN : e.key === "ArrowDown" ? -KEY_PAN : 0
        glide(s0, x.get() + dx, y.get() + dy)
      }
    }
    shell.addEventListener("keydown", onKeyDown)
    const onClick = (e: MouseEvent) => {
      const button = e.target instanceof Element ? e.target.closest("button") : null
      if (button === null) return
      if (button === zoomButton) toggleZoom()
      else if (button === closeButton) send(LightboxMessage.Dismiss())
    }
    chrome.addEventListener("click", onClick)

    // --- the flight to and from the origin ---
    const landing = (): Landing => {
      const origin = current.origin === "" ? null : document.querySelector<HTMLElement>(current.origin)
      if (origin && img.offsetWidth > 0) {
        const r = frame.getBoundingClientRect()
        const o = origin.getBoundingClientRect()
        if (o.width > 0) {
          const s = o.width / img.offsetWidth
          const rad = Number.parseFloat(getComputedStyle(origin).borderTopLeftRadius) || 9
          return {
            dx: o.left + o.width / 2 - (r.left + r.width / 2),
            dy: o.top + o.height / 2 - (r.top + r.height / 2),
            s,
            o: 1,
            r: rad / s
          }
        }
      }
      return { dx: 0, dy: 10, s: 0.97, o: 0, r: 14 }
    }

    let runs: Array<AnimationPlaybackControls> = []
    let generation = 0
    const stopRuns = () => {
      for (const run of runs) run.stop()
      runs = []
    }

    // The layout effect: the landing, before the first paint.
    if (current.reduced) {
      fx.set(0)
      fy.set(0)
      fs.set(1)
      fo.set(1)
      fr.set(14)
    } else {
      const d = landing()
      fx.set(d.dx)
      fy.set(d.dy)
      fs.set(d.s)
      fo.set(d.o)
      fr.set(d.r)
      runs = [
        animate(fx, 0, HOME as never),
        animate(fy, 0, HOME as never),
        animate(fs, 1, HOME as never),
        animate(fo, 1, HOME as never),
        animate(fr, 14, HOME as never)
      ]
    }

    // The effect: the page held, the frame focused, and both undone at unmount.
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const body = document.body
    const overflow = body.style.overflow
    const padding = body.style.paddingRight
    const gap = window.innerWidth - document.documentElement.clientWidth
    const base = Number.parseFloat(getComputedStyle(body).paddingRight) || 0
    body.style.overflow = "hidden"
    if (gap > 0) body.style.paddingRight = `${base + gap}px`
    frame.focus({ preventScroll: true })

    // The enter: the veil and the chrome fade in, the holder loses its blur.
    const enterFades = () => {
      const fade = current.reduced ? { duration: 0 } : VEIL
      return [
        animate(veil, { opacity: 1 }, fade as never),
        animate(chrome, { opacity: 1 }, fade as never),
        animate(
          holder,
          { filter: "blur(0px)" },
          (current.reduced ? { duration: 0 } : { duration: 0.35, ease: EASE }) as never
        )
      ]
    }
    runs.push(...enterFades())
    send(LightboxMessage.Shown())

    const exit = () => {
      const id = ++generation
      stopRuns()
      const exits: Array<AnimationPlaybackControls> = []
      if (current.reduced) {
        exits.push(animate(veil, { opacity: 0 }, { duration: 0 } as never))
        exits.push(animate(fo, 0, { duration: 0.12 } as never))
        exits.push(animate(x, 0, { duration: 0 } as never))
        exits.push(animate(y, 0, { duration: 0 } as never))
        exits.push(animate(scale, 1, { duration: 0 } as never))
        exits.push(animate(chrome, { opacity: 0 }, { duration: 0 } as never))
      } else {
        exits.push(animate(veil, { opacity: 0 }, { duration: 0.3, ease: EASE } as never))
        const d = landing()
        animate(fr, d.r, HOME as never)
        exits.push(animate(fx, d.dx, HOME as never))
        exits.push(animate(fy, d.dy, HOME as never))
        exits.push(animate(fs, d.s, HOME as never))
        exits.push(animate(fo, d.o, HOME as never))
        exits.push(animate(holder, { filter: "blur(4px)" }, HOME as never))
        exits.push(animate(x, 0, HOME as never))
        exits.push(animate(y, 0, HOME as never))
        exits.push(animate(scale, 1, HOME as never))
        exits.push(animate(chrome, { opacity: 0 }, EXIT as never))
      }
      runs = exits
      Promise.all(exits.map((run) => run.finished)).then(
        () => {
          if (id === generation) send(LightboxMessage.Exited())
        },
        () => undefined
      )
    }

    last = args
    const cleanup = (() => {
      generation++
      stopRuns()
      if (timer !== null) clearTimeout(timer)
      for (const off of offs) off()
      frame.removeEventListener("pointerdown", onPointerDown)
      frame.removeEventListener("pointermove", onPointerMove)
      frame.removeEventListener("pointerup", onPointerUp)
      frame.removeEventListener("pointercancel", onCancel)
      frame.removeEventListener("lostpointercapture", onCancel)
      frame.removeEventListener("dblclick", onDoubleClick)
      frame.removeEventListener("wheel", onWheel)
      window.removeEventListener("blur", onBlur)
      shell.removeEventListener("keydown", onKeyDown)
      chrome.removeEventListener("click", onClick)
      body.style.overflow = overflow
      body.style.paddingRight = padding
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      const was = last
      last = next
      current = next
      if (was === undefined) return
      if (was.present && !next.present) exit()
      else if (!was.present && next.present) {
        generation++
        stopRuns()
        runs = enterFades()
      }
    }
    return cleanup
  },
  { restart: "update" }
)

const LightboxState = Html.component({
  name: "IxLightbox",
  props: Schema.Struct({
    open: Schema.Boolean,
    maxScale: Schema.Number,
    origin: Schema.String
  }),
  model: Schema.Struct({ step: Schema.Number, settled: Schema.Number, shown: Schema.Boolean }),
  message: LightboxMessage,
  events: LightboxEvents
}).make({
  init: () => ({ step: 0, settled: 0, shown: false }),
  update: {
    Mark: ($, { step }) => $.evolve({ step }),
    Settle: ($, { settled }) => $.evolve({ settled }),
    Dismiss: ($) => $.emit(LightboxEvents.Closed()),
    Shown: ($) => $.evolve({ shown: true }),
    Exited: ($) => $.evolve({ shown: false, step: 0, settled: 0 })
  },
  parts: (p, model) => {
    const top = Math.max(1.1, p.props.maxScale)
    return {
      rendered: p.props.open || model.shown,
      zoomed: model.step > 0,
      settledZoom: 1 + (model.settled / CELLS) * (top - 1),
      stage: p.part((b: any) =>
        b.onMount(
          StageEffects({
            present: p.props.open,
            reduced: reducedMotion(),
            maxScale: p.props.maxScale,
            origin: p.props.origin,
            zoomed: model.step > 0
          }).pipe(Mount.map((message: unknown) => message))
        )
      )
    }
  }
})

export interface LightboxOptions<M> {
  /** Tells two lightboxes in one view apart. */
  readonly key?: string | undefined
  readonly open: boolean
  readonly onClose: () => M | undefined
  readonly src: string
  readonly alt: string
  /** CSS selector of the element the image flies from and back to. */
  readonly origin?: string | undefined
  readonly caption?: string | undefined
  readonly width?: number | undefined
  readonly height?: number | undefined
  readonly maxScale?: number | undefined
  readonly className?: string | undefined
}

const searchGlyph = (h: any, zoomed: boolean, glyph: any, glyphStyle: Record<string, string>) =>
  h.svg
    .attrs({
      viewBox: "0 0 256 256",
      class: "size-[0.9375rem]",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "16",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    })
    .children(
      h.circle.attrs({ cx: "116", cy: "116", r: "84" }),
      h.path.attrs({ d: "M175.4 175.4 224 224M84 116h64" }),
      h.path.attrs({ d: "M116 84v64" }).style(glyphStyle).onMount(motion(glyph))
    )

/**
 * A full-screen image viewer: flies from its thumbnail, zooms by wheel, keys
 * and double click, pans by drag, and flies back. Escape returns home first,
 * then closes.
 */
export const Lightbox = <M>(h: Html.H<M>, options: LightboxOptions<M>) => {
  const uid = h.id("ix-lightbox", options.key)
  const titleId = `${uid}-title`
  const hintId = `${uid}-hint`
  const reduced = reducedMotion()
  const maxScale = options.maxScale ?? 4
  const className = options.className ?? ""
  return LightboxState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { open: options.open, maxScale, origin: options.origin ?? "" },
    onEmit: { Closed: () => options.onClose() },
    view: (parts: any) => {
      const zoomed: boolean = parts.zoomed
      const glyph = {
        initial: false as const,
        animate: { opacity: zoomed ? 0 : 1 },
        transition: reduced ? { duration: 0 } : GLYPH
      }
      const glyphStyle = freeze(uid, "glyph", () => firstStyle(glyph))
      return h.div.attr("class", "contents").children(
        parts.rendered
          ? parts.stage(
            h.div
              .key("lightbox")
              .attr("role", "dialog")
              .attr("aria-modal", "true")
              .attr("aria-labelledby", titleId)
              .attr("class", `fixed inset-0 z-50 ${className}`)
              .popover("manual", true)
              .style(topLayerStyle())
          ).children(
            h.div
              .attr("aria-hidden", "true")
              .attr("class", "absolute inset-0 bg-black/80")
              .style({ opacity: "0" }),
            h.div
              .attr("data-lightbox-focus", "1")
              .attr("tabindex", "-1")
              .attr("role", "group")
              .attr("aria-labelledby", titleId)
              .attr("aria-describedby", hintId)
              .attr(
                "class",
                `absolute inset-0 overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                  zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
                }`
              )
              .style({ touchAction: "none", WebkitTouchCallout: "none" } as any)
              .children(
                h.div
                  .attr("class", "absolute inset-0 flex items-center justify-center p-4 sm:p-14")
                  .style(reduced ? { opacity: "1", filter: "blur(0px)" } : { opacity: "0", filter: "blur(6px)" })
                  .children(
                    h.img
                      .attr("src", options.src)
                      .attr("alt", options.alt)
                      .attr("width", options.width === undefined ? undefined : `${options.width}`)
                      .attr("height", options.height === undefined ? undefined : `${options.height}`)
                      .attr("draggable", "false")
                      .attr("class", "max-h-full max-w-full object-contain")
                      .style({ borderRadius: "14px" })
                  )
              ),
            h.div
              .attr("class", "pointer-events-none absolute inset-0 flex items-start justify-between gap-3 p-3 sm:p-4")
              .style({ opacity: "0" })
              .children(
                h.p
                  .attr("id", titleId)
                  .attr(
                    "class",
                    "pointer-events-auto max-w-[65%] truncate rounded-md border border-border bg-card px-2.5 py-1.5 text-[0.7813rem] text-card-foreground"
                  )
                  .children(options.caption ?? options.alt),
                h.div.attr("class", "pointer-events-auto flex items-center gap-2").children(
                  h.button
                    .attr("data-lightbox-focus", "1")
                    .attr("type", "button")
                    .attr("aria-label", zoomed ? "Zoom out" : "Zoom in")
                    .attr("class", CHROME_BUTTON)
                    .children(searchGlyph(h, zoomed, glyph, glyphStyle)),
                  h.button
                    .attr("data-lightbox-focus", "1")
                    .attr("type", "button")
                    .attr("aria-label", "Close")
                    .attr("class", CHROME_BUTTON)
                    .children(
                      h.svg
                        .attrs({
                          viewBox: "0 0 256 256",
                          class: "size-[0.9375rem]",
                          fill: "none",
                          stroke: "currentColor",
                          "stroke-width": "16",
                          "stroke-linecap": "round",
                          "stroke-linejoin": "round",
                          "aria-hidden": "true"
                        })
                        .children(h.path.attrs({ d: "M200 56 56 200M200 200 56 56" }))
                    )
                )
              ),
            h.p
              .attr("id", hintId)
              .attr("class", "sr-only")
              .children(
                "Scroll to zoom toward the pointer, or press plus and minus. Drag or use the arrow keys to pan, and double-click to switch between fit and close-up. Press zero to return to the starting frame; Escape returns home first, then closes."
              ),
            h.p.attr("role", "status").attr("class", "sr-only").children(`Zoom ${(parts.settledZoom as number).toFixed(1)} times`)
          )
          : null
      )
    }
  } as any)
}
