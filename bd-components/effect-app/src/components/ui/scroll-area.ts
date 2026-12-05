import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// -----------------------------------------------------------------------------
// Radix's scroll area, without React
// -----------------------------------------------------------------------------
//
// The kit's `ScrollArea` is another design (Base UI's: no `type`, a 16px
// minimum thumb, no hide delay), so this is a port of `@radix-ui/react-scroll-area`
// 1.4 itself: the same markup, the same thumb maths (18px minimum, position
// as `translate3d`), the same `type` behaviors (`hover`, `scroll`, `auto`,
// `always`), the same drag, track press and wheel handling, and the same CSS
// variables (`--radix-scroll-area-corner-*`, `--radix-scroll-area-thumb-*`).
// One mount on the root does what Radix's context and effects do; it writes
// the values that change with scrolling (thumb transform and size, `data-state`)
// straight to the elements, as the kit's own scroll area does.

// Radix ships these rules in an inline <style>; Effect UI has no <style> element
// in a view, so the same rules ride on the viewport as utility classes.
const viewportRules = "[scrollbar-width:none] [-ms-overflow-style:none] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden"

type Axis = "x" | "y"
type ScrollType = "hover" | "scroll" | "auto" | "always"

const MIN_THUMB = 18

const linearScale = (input: readonly [number, number], output: readonly [number, number]) => (value: number) => {
  if (input[0] === input[1] || output[0] === output[1]) return output[0]
  const ratio = (output[1] - output[0]) / (input[1] - input[0])
  return output[0] + ratio * (value - input[0])
}

const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value))

const toInt = (value: string) => (value ? Number.parseInt(value, 10) : 0)

interface Sizes {
  content: number
  viewport: number
  size: number
  padStart: number
  padEnd: number
}

const RadixScrollArea = Mount.make(
  "RadixScrollArea",
  {
    args: {
      type: Schema.String,
      hideDelay: Schema.Number,
      dir: Schema.String,
      forceMount: Schema.Boolean
    }
  },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const root = node
      const viewport = root.querySelector<HTMLElement>(":scope > [data-radix-scroll-area-viewport]")
      if (viewport === null) return Component.noop
      const document = root.ownerDocument
      let current = args
      const ltr = () => current.dir !== "rtl"
      const cleanups: Array<() => void> = []
      const on = <E extends Event>(
        target: EventTarget,
        type: string,
        handler: (event: E) => void,
        options?: AddEventListenerOptions | boolean
      ) => {
        target.addEventListener(type, handler as EventListener, options)
        cleanups.push(() => target.removeEventListener(type, handler as EventListener, options))
      }
      const debounce = (fn: () => void, ms: number) => {
        let timer = 0
        cleanups.push(() => window.clearTimeout(timer))
        return () => {
          window.clearTimeout(timer)
          timer = window.setTimeout(fn, ms)
        }
      }
      const observe = (element: Element, fn: () => void) => {
        let frame = 0
        const observer = new ResizeObserver(() => {
          cancelAnimationFrame(frame)
          frame = requestAnimationFrame(fn)
        })
        observer.observe(element)
        cleanups.push(() => {
          cancelAnimationFrame(frame)
          observer.disconnect()
        })
      }

      // Presence: a scrollbar that is not present is hidden, as Radix leaves
      // it unmounted.
      let hoverVisible = false
      let scrollState: "hidden" | "scrolling" | "interacting" | "idle" = "hidden"
      const overflow: Record<Axis, boolean> = { x: false, y: false }
      const bars: Array<{ readonly axis: Axis; readonly apply: () => void }> = []

      const makeBar = (axis: Axis) => {
        const el = root.querySelector<HTMLElement>(
          `:scope > [data-orientation=${axis === "x" ? "horizontal" : "vertical"}]`
        )
        if (el === null) return null
        const horizontal = axis === "x"
        const thumb = el.firstElementChild as HTMLElement | null
        const sizes: Sizes = { content: 0, viewport: 0, size: 0, padStart: 0, padEnd: 0 }
        let pointerOffset = 0
        let rect: DOMRect | null = null
        let userSelect = ""

        const ratio = () => {
          const value = sizes.viewport / sizes.content
          return Number.isNaN(value) ? 0 : value
        }
        const thumbSize = () => Math.max((sizes.size - sizes.padStart - sizes.padEnd) * ratio(), MIN_THUMB)
        const hasThumb = () => ratio() > 0 && ratio() < 1
        const position = () => (horizontal ? viewport.scrollLeft : viewport.scrollTop)
        const setPosition = (value: number) => {
          if (horizontal) viewport.scrollLeft = value
          else viewport.scrollTop = value
        }
        const thumbOffset = (scroll: number) => {
          const track = sizes.size - sizes.padStart - sizes.padEnd
          const max = sizes.content - sizes.viewport
          const range: readonly [number, number] = horizontal && !ltr() ? [max * -1, 0] : [0, max]
          return linearScale([0, max], [0, track - thumbSize()])(clamp(scroll, range))
        }
        const placeThumb = () => {
          if (thumb === null) return
          const offset = thumbOffset(position())
          thumb.style.transform = horizontal ? `translate3d(${offset}px, 0, 0)` : `translate3d(0, ${offset}px, 0)`
        }
        const scrollFromPointer = (pointer: number) => {
          const size = thumbSize()
          const offset = pointerOffset || size / 2
          const min = sizes.padStart + offset
          const maxPointer = sizes.size - sizes.padEnd - (size - offset)
          const max = sizes.content - sizes.viewport
          const range: readonly [number, number] = horizontal && !ltr() ? [max * -1, 0] : [0, max]
          return linearScale([min, maxPointer], range)(pointer)
        }
        const measure = () => {
          const style = getComputedStyle(el)
          const padding = horizontal
            ? { start: toInt(style.paddingLeft), end: toInt(style.paddingRight) }
            : { start: toInt(style.paddingTop), end: toInt(style.paddingBottom) }
          sizes.content = horizontal ? viewport.scrollWidth : viewport.scrollHeight
          sizes.viewport = horizontal ? viewport.offsetWidth : viewport.offsetHeight
          sizes.size = horizontal ? el.clientWidth : el.clientHeight
          sizes.padStart = padding.start
          sizes.padEnd = padding.end
          el.style.setProperty(
            horizontal ? "--radix-scroll-area-thumb-width" : "--radix-scroll-area-thumb-height",
            `${thumbSize()}px`
          )
          if (thumb !== null) {
            thumb.style.display = hasThumb() ? "" : "none"
            thumb.setAttribute("data-state", hasThumb() ? "visible" : "hidden")
          }
          placeThumb()
        }
        const measureOverflow = () => {
          overflow[axis] = horizontal
            ? viewport.offsetWidth < viewport.scrollWidth
            : viewport.offsetHeight < viewport.scrollHeight
          apply()
        }
        const apply = () => {
          // Radix: hover / scroll wrap the always-visible bar in a Presence on
          // their own state, `auto` (inside hover) on overflow.
          const force = current.forceMount
          let present = true
          let state: string | null = null
          switch (current.type) {
            case "hover":
              present = (force || hoverVisible) && (force || overflow[axis])
              state = hoverVisible ? "visible" : "hidden"
              break
            case "scroll":
              present = force || scrollState !== "hidden"
              state = scrollState === "hidden" ? "hidden" : "visible"
              break
            case "auto":
              present = force || overflow[axis]
              state = overflow[axis] ? "visible" : "hidden"
              break
          }
          el.style.display = present ? "" : "none"
          if (state === null) el.removeAttribute("data-state")
          else el.setAttribute("data-state", state)
        }
        const drag = (event: PointerEvent) => {
          if (rect === null) return
          const x = event.clientX - rect.left
          const y = event.clientY - rect.top
          setPosition(scrollFromPointer(horizontal ? x : y))
        }

        on<PointerEvent>(el, "pointerdown", (event) => {
          if (event.button !== 0) return
          ;(event.target as Element).setPointerCapture(event.pointerId)
          rect = el.getBoundingClientRect()
          userSelect = document.body.style.webkitUserSelect
          document.body.style.webkitUserSelect = "none"
          viewport.style.scrollBehavior = "auto"
          drag(event)
        })
        on<PointerEvent>(el, "pointermove", drag)
        on<PointerEvent>(el, "pointerup", (event) => {
          const target = event.target as Element
          if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
          document.body.style.webkitUserSelect = userSelect
          viewport.style.scrollBehavior = ""
          rect = null
        })
        if (thumb !== null) {
          on<PointerEvent>(
            thumb,
            "pointerdown",
            (event) => {
              const box = thumb.getBoundingClientRect()
              pointerOffset = horizontal ? event.clientX - box.left : event.clientY - box.top
            },
            true
          )
          on(thumb, "pointerup", () => {
            pointerOffset = 0
          })
        }
        on<WheelEvent>(
          document,
          "wheel",
          (event) => {
            if (!el.contains(event.target as Node)) return
            const next = horizontal ? viewport.scrollLeft + event.deltaX : viewport.scrollTop + event.deltaY
            setPosition(next)
            const max = sizes.content - sizes.viewport
            if (next > 0 && next < max) event.preventDefault()
          },
          { passive: false }
        )
        const resize = debounce(measure, 10)
        observe(el, resize)
        observe(content ?? viewport, resize)
        observe(viewport, debounce(measureOverflow, 10))
        if (content !== null) observe(content, debounce(measureOverflow, 10))
        // Radix measures in layout effects and lets the first resize
        // observation settle: measure now as well.
        measure()
        measureOverflow()
        return { axis, apply, place: placeThumb }
      }

      const content = viewport.firstElementChild as HTMLElement | null
      const made = [makeBar("y"), makeBar("x")].filter((bar): bar is NonNullable<typeof bar> => bar !== null)
      for (const bar of made) bars.push(bar)
      const applyAll = () => bars.forEach((bar) => bar.apply())

      // The thumb follows the viewport's scroll, including momentum that
      // fires no event: Radix polls every frame until 100ms after the last one.
      let frame = 0
      let previous = { left: viewport.scrollLeft, top: viewport.scrollTop }
      const stopPolling = debounce(() => {
        cancelAnimationFrame(frame)
        frame = 0
      }, 100)
      const poll = () => {
        const next = { left: viewport.scrollLeft, top: viewport.scrollTop }
        if (next.left !== previous.left || next.top !== previous.top) made.forEach((bar) => bar.place())
        previous = next
        frame = requestAnimationFrame(poll)
      }
      cleanups.push(() => cancelAnimationFrame(frame))
      on(viewport, "scroll", () => {
        stopPolling()
        if (frame === 0) {
          previous = { left: viewport.scrollLeft, top: viewport.scrollTop }
          frame = requestAnimationFrame(poll)
        }
        made.forEach((bar) => bar.place())
      })

      // type="hover": visible while the pointer is in the root, hidden
      // `scrollHideDelay` after it leaves.
      let hideTimer = 0
      cleanups.push(() => window.clearTimeout(hideTimer))
      on(root, "pointerenter", () => {
        window.clearTimeout(hideTimer)
        hoverVisible = true
        applyAll()
      })
      on(root, "pointerleave", () => {
        hideTimer = window.setTimeout(() => {
          hoverVisible = false
          applyAll()
        }, current.hideDelay)
      })

      // type="scroll": hidden -> scrolling -> idle -> hidden, interacting
      // while the pointer is on the bar.
      let hideScroll = 0
      let endScroll = 0
      cleanups.push(() => {
        window.clearTimeout(hideScroll)
        window.clearTimeout(endScroll)
      })
      const send = (event: "SCROLL" | "SCROLL_END" | "POINTER_ENTER" | "POINTER_LEAVE" | "HIDE") => {
        const table: Record<string, Partial<Record<string, typeof scrollState>>> = {
          hidden: { SCROLL: "scrolling" },
          scrolling: { SCROLL_END: "idle", POINTER_ENTER: "interacting" },
          interacting: { SCROLL: "interacting", POINTER_LEAVE: "idle" },
          idle: { HIDE: "hidden", SCROLL: "scrolling", POINTER_ENTER: "interacting" }
        }
        const next = table[scrollState]?.[event]
        if (next === undefined || next === scrollState) return
        scrollState = next
        window.clearTimeout(hideScroll)
        if (scrollState === "idle") hideScroll = window.setTimeout(() => send("HIDE"), current.hideDelay)
        applyAll()
      }
      let lastScroll = { left: viewport.scrollLeft, top: viewport.scrollTop }
      on(viewport, "scroll", () => {
        const next = { left: viewport.scrollLeft, top: viewport.scrollTop }
        if (next.left !== lastScroll.left || next.top !== lastScroll.top) {
          send("SCROLL")
          window.clearTimeout(endScroll)
          endScroll = window.setTimeout(() => send("SCROLL_END"), 100)
        }
        lastScroll = next
      })
      for (const bar of ["x", "y"] as const) {
        const element = root.querySelector<HTMLElement>(
          `:scope > [data-orientation=${bar === "x" ? "horizontal" : "vertical"}]`
        )
        if (element === null) continue
        on(element, "pointerenter", () => send("POINTER_ENTER"))
        on(element, "pointerleave", () => send("POINTER_LEAVE"))
      }

      // The corner: where both scrollbars meet, unless the type is "scroll".
      const barX = root.querySelector<HTMLElement>(":scope > [data-orientation=horizontal]")
      const barY = root.querySelector<HTMLElement>(":scope > [data-orientation=vertical]")
      const corner = root.querySelector<HTMLElement>(
        ":scope > div:not([data-orientation]):not([data-radix-scroll-area-viewport])"
      )
      const measureCorner = () => {
        const has = barX !== null && barY !== null && current.type !== "scroll"
        const width = has ? barY.offsetWidth : 0
        const height = has ? barX.offsetHeight : 0
        root.style.setProperty("--radix-scroll-area-corner-width", `${width}px`)
        root.style.setProperty("--radix-scroll-area-corner-height", `${height}px`)
        if (corner !== null) {
          corner.style.display = width && height ? "" : "none"
          corner.style.width = `${width}px`
          corner.style.height = `${height}px`
        }
      }
      if (barX !== null && barY !== null) {
        observe(barX, measureCorner)
        observe(barY, measureCorner)
      }
      measureCorner()
      applyAll()

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          for (const cleanup of cleanups) cleanup()
          root.style.setProperty("--radix-scroll-area-corner-width", "0px")
          root.style.setProperty("--radix-scroll-area-corner-height", "0px")
        })
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          current = next
          measureCorner()
          applyAll()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>

export interface ScrollBarOptions {
  readonly orientation?: "vertical" | "horizontal" | undefined
  readonly className?: string | undefined
  /** Whether Radix keeps the bar mounted without overflow, `true` by default in `ScrollArea`. */
  readonly forceMount?: boolean | undefined
  /** The scroll area's `type`, which decides the bar's first `data-state`. */
  readonly type?: ScrollType | undefined
}

/**
 * `<ScrollBar>`: the track and its thumb, with the shadcn classes. `ScrollArea`
 * draws it; it is exported for scroll areas that build their own structure.
 */
const ScrollBar = <M>(h: Html.H<M>, options: ScrollBarOptions = {}): Div<M> => {
  const { orientation = "vertical", className, type = "hover" } = options
  const vertical = orientation === "vertical"
  const state = type === "always" ? undefined : "hidden"
  const bar = h.div.attrs({
    "data-orientation": orientation,
    ...(state === undefined ? {} : { "data-state": state }),
    class: cn(
      "flex touch-none select-none transition-colors",
      orientation === "vertical" && "h-full w-2.5 border-l border-l-transparent p-[0.0625rem]",
      orientation === "horizontal" && "h-2.5 flex-col border-t border-t-transparent p-[0.0625rem]",
      className
    ),
    style: vertical
      ? "position:absolute;top:0;right:0;bottom:var(--radix-scroll-area-corner-height);--radix-scroll-area-thumb-height:18px"
      : "position:absolute;bottom:0;left:0;right:var(--radix-scroll-area-corner-width);--radix-scroll-area-thumb-width:18px"
  } as any)
  return bar.children(
    h.div.attrs({
      "data-state": "hidden",
      class: cn("relative rounded-full bg-border", vertical && "flex-1"),
      style: "width:var(--radix-scroll-area-thumb-width);height:var(--radix-scroll-area-thumb-height)"
    } as any)
  ) as any
}

export interface ScrollAreaOptions {
  /** The root's classes, merged with `relative overflow-hidden`. */
  readonly className?: string | undefined
  readonly orientation?: "vertical" | "horizontal" | "both" | undefined
  readonly scrollbarGutter?: boolean | undefined
  /** Without it the bars stay mounted without overflow (Radix's `forceMount`). */
  readonly scrollbarOverflowOnly?: boolean | undefined
  readonly scrollFade?: boolean | undefined
  readonly viewportClassName?: string | undefined
  /** Radix's `type`: when the scrollbars show. `"hover"` by default. */
  readonly type?: ScrollType | undefined
  /** Milliseconds after the pointer leaves, or scrolling ends, before the bars hide. 600 by default. */
  readonly scrollHideDelay?: number | undefined
  readonly dir?: "ltr" | "rtl" | undefined
}

/**
 * Radix `ScrollArea` as shadcn styles it. Returns the content element (the
 * `display: table` wrapper Radix puts in the viewport): chain the children.
 *
 * ```ts
 * ScrollArea(h, { className: "h-72 w-48 rounded-md border" }).children(h.div.class("p-4").children(...))
 * ```
 */
const ScrollArea = <M>(h: Html.H<M>, options: ScrollAreaOptions = {}): Div<M> => {
  const {
    className,
    orientation = "vertical",
    scrollbarGutter,
    scrollbarOverflowOnly,
    scrollFade,
    viewportClassName,
    type = "hover",
    scrollHideDelay = 600,
    dir = "ltr"
  } = options
  const vertical = orientation !== "horizontal"
  const horizontal = orientation !== "vertical"
  const forceMount = scrollbarOverflowOnly !== true
  const rootClass = cn(
    "relative overflow-hidden",
    scrollbarGutter && "[scrollbar-gutter:stable]",
    scrollFade &&
      "[mask-image:linear-gradient(to_bottom,transparent,oklch(0_0_0)_1rem,oklch(0_0_0)_calc(100%-1rem),transparent)]",
    className
  )
  return h.div.attr("style", "min-width:100%;display:table").forward((content: any) =>
    h.div
      .attrs({
        class: rootClass,
        dir,
        style: "position:relative;--radix-scroll-area-corner-width:0px;--radix-scroll-area-corner-height:0px"
      } as any)
      .onMount(RadixScrollArea({ type, hideDelay: scrollHideDelay, dir, forceMount }))
      .children(
        h.div
          .attrs({
            "data-radix-scroll-area-viewport": "",
            class: cn(viewportRules, "h-full w-full rounded-[inherit]", viewportClassName),
            style: `overflow-x:${horizontal ? "scroll" : "hidden"};overflow-y:${vertical ? "scroll" : "hidden"}`
          } as any)
          .children(content),
        vertical ? ScrollBar(h, { orientation: "vertical", type }) : undefined,
        horizontal ? ScrollBar(h, { orientation: "horizontal", type }) : undefined,
        vertical && horizontal && type !== "scroll"
          ? h.div.attrs({
            style: "display:none;position:absolute;right:0;bottom:0"
          } as any)
          : undefined
      ) as any
  ) as any
}

/** `<ScrollAreaContent>`: a `min-w-fit` wrapper for the viewport's children. */
const ScrollAreaContent = <M>(h: Html.H<M>, options: { readonly className?: string | undefined } = {}) =>
  h.div.attr("class", cn("min-w-fit", options.className))

export { ScrollArea, ScrollAreaContent, ScrollBar }
