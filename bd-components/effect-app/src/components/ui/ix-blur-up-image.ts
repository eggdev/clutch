import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, freeze } from "./_motion-small.ts"
import { motion, reducedMotion } from "@/lib/motion"

const DEVELOP = { duration: 0.65, ease: [0.23, 1, 0.32, 1] } as const

const INSTANT = { duration: 0 } as const

export type BlurUpStatus = "loading" | "ready" | "error"

const Status = Schema.Literals(["loading", "ready", "error"])

const RADIUS = {
  5: "rounded-sm",
  6: "rounded-md",
  9: "rounded-md",
  11: "rounded-lg",
  14: "rounded-xl"
} satisfies Record<5 | 6 | 9 | 11 | 14, string>

const BlurUpMessage = UiSchema.TaggedEnum({
  Settled: { status: Status, instant: Schema.Boolean }
})

export const BlurUpEvents = UiSchema.TaggedEnum({
  Ready: {},
  Failed: {}
})

/**
 * `useBlurUpImage`: loading, ready or error for the image inside the root
 * element, and whether the change should skip its animation because the
 * image was already cached.
 */
const WatchImage = behavior(
  "BlurUpWatchImage",
  { src: Schema.String, srcSet: Schema.String },
  ({ node, args, send }) => {
    const img = node.querySelector<HTMLImageElement>(":scope > img:last-of-type")
    const settle = (status: BlurUpStatus, instant: boolean) =>
      send(BlurUpMessage.Settled({ status, instant }) as never)
    if (img === null) {
      settle("loading", false)
      return
    }
    let stop: (() => void) | undefined
    // The layout effect of `useBlurUpImage`: it runs right after the DOM
    // write, before the browser can fire the image's `load`. A mutation
    // observer's callback runs at the same point, so `complete` tells a
    // cached image from one still loading, as it does in React.
    const evaluate = (src: string) => {
      stop?.()
      stop = undefined
      if (src === "") {
        settle("loading", false)
        return
      }
      let alive = true
      const cached = img.complete && img.naturalWidth > 0
      const reveal = () => {
        if (alive) settle("ready", cached)
      }
      const fail = () => {
        if (alive) settle("error", cached)
      }
      if (img.complete) {
        if (cached) reveal()
        else fail()
        stop = () => {
          alive = false
        }
        return
      }
      settle("loading", false)
      const onLoad = () => {
        if (!alive) return
        if (img.decode instanceof Function) {
          img.decode().then(reveal, fail)
          return
        }
        reveal()
      }
      img.addEventListener("load", onLoad)
      img.addEventListener("error", fail)
      stop = () => {
        alive = false
        img.removeEventListener("load", onLoad)
        img.removeEventListener("error", fail)
      }
    }
    evaluate(args.src)
    const observer = new MutationObserver(() => evaluate(img.getAttribute("src") ?? ""))
    observer.observe(img, { attributes: true, attributeFilter: ["src", "srcset"] })
    return () => {
      observer.disconnect()
      stop?.()
    }
  },
  { restart: false }
)

const BlurUpState = Html.component({
  name: "BlurUpImage",
  props: Schema.Struct({ src: Schema.String, srcSet: Schema.String }),
  model: Schema.Struct({ status: Status, instant: Schema.Boolean }),
  message: BlurUpMessage,
  events: BlurUpEvents
}).make({
  init: () => ({ status: "loading" as const, instant: false }),
  update: {
    Settled: ($, { status, instant }) => {
      const next = $.evolve({ status, instant })
      return status === "ready"
        ? next.emit(BlurUpEvents.Ready())
        : status === "error"
        ? next.emit(BlurUpEvents.Failed())
        : next
    }
  },
  parts: (p, model) => ({
    status: model.status,
    instant: model.instant,
    root: p.part((b) => b.onMount(WatchImage({ src: p.props.src, srcSet: p.props.srcSet })))
  })
})

export interface BlurUpImageOptions<M> {
  readonly key?: string | undefined
  readonly src?: string | undefined
  readonly alt: string
  readonly width: number
  readonly height: number
  readonly placeholder?: string | undefined
  readonly color?: string | undefined
  readonly blur?: number | undefined
  readonly radius?: 5 | 6 | 9 | 11 | 14 | undefined
  readonly srcSet?: string | undefined
  readonly sizes?: string | undefined
  readonly loading?: "lazy" | "eager" | undefined
  readonly fetchPriority?: "high" | "low" | "auto" | undefined
  readonly onReady?: (() => M | undefined) | undefined
  readonly onError?: (() => M | undefined) | undefined
  readonly className?: string | undefined
}

const loadingTarget = { opacity: 0, filter: "blur(18px) saturate(0.6)", scale: 1.06 }
const readyTarget = { opacity: 1, filter: "blur(0px) saturate(1)", scale: 1 }

const errorIcon =
  "M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16h64a8,8,0,0,0,7.59-5.47l14.83-44.48L163,151.43a8.07,8.07,0,0,0,4.46-4.46l14.62-36.55,44.48-14.83A8,8,0,0,0,232,88V56A16,16,0,0,0,216,40ZM112.41,157.47,98.23,200H40V172l52-52,30.42,30.42L117,152.57A8,8,0,0,0,112.41,157.47ZM216,82.23,173.47,96.41a8,8,0,0,0-4.9,4.62l-14.72,36.82L138.58,144l-35.27-35.27a16,16,0,0,0-22.62,0L40,149.37V56H216Zm12.68,33a8,8,0,0,0-7.21-1.1l-23.8,7.94a8,8,0,0,0-4.9,4.61l-14.31,35.77-35.77,14.31a8,8,0,0,0-4.61,4.9l-7.94,23.8A8,8,0,0,0,137.73,216H216a16,16,0,0,0,16-16V121.73A8,8,0,0,0,228.68,115.24ZM216,200H148.83l3.25-9.75,35.51-14.2a8.07,8.07,0,0,0,4.46-4.46l14.2-35.51,9.75-3.25Z"

/**
 * An image that blurs up from a placeholder once it has loaded and decoded.
 * Returns the root element.
 */
export const BlurUpImage = <M, C extends View.Content<M, any> = never>(h: Html.H<M>, options: BlurUpImageOptions<M>) => {
  const uid = h.id("blur-up", options.key)
  const reduced = reducedMotion()
  const {
    src,
    alt,
    width,
    height,
    placeholder,
    color,
    blur = 14,
    radius = 11,
    srcSet,
    sizes,
    loading = "lazy",
    fetchPriority,
    className = ""
  } = options
  return BlurUpState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { src: src ?? "", srcSet: srcSet ?? "" },
    onEmit: {
      Ready: () => options.onReady?.(),
      Failed: () => options.onError?.()
    },
    view: (image: any) => {
      const shown = image.status === "ready"
      const still = reduced || image.instant
      const transition = still ? INSTANT : DEVELOP
      const target = still
        ? { opacity: shown ? 1 : 0 }
        : shown
        ? readyTarget
        : loadingTarget
      const imgMotion = { initial: false as const, animate: target, transition }
      const first = freeze(uid, "img", () => {
        // The first paint is the loading state.
        return reduced
          ? { opacity: "0" }
          : { opacity: "0", filter: "blur(18px) saturate(0.6)", transform: "scale(1.06)" }
      })
      const errorMotion = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition }
      return image.root(
        h.div
          .attr("aria-busy", image.status === "loading" ? "true" : "false")
          .style({
            aspectRatio: `${width} / ${height}`,
            ...(color === undefined ? {} : { backgroundColor: color })
          })
          .attr("class", `relative w-full overflow-hidden bg-muted ${RADIUS[radius]} ${className}`)
      ).children(
        placeholder
          ? h.img
            .attr("src", placeholder)
            .attr("alt", "")
            .attr("aria-hidden", "true")
            .attr("draggable", "false")
            .attr("class", "absolute inset-0 h-full w-full object-cover")
            .style({ filter: `blur(${blur}px)`, transform: "scale(1.08)" })
          : null,
        h.img
          .attr("src", src)
          .attr("srcset", srcSet)
          .attr("sizes", sizes)
          .attr("alt", alt)
          .attr("width", String(width))
          .attr("height", String(height))
          .attr("loading", loading)
          .attr("fetchpriority", fetchPriority)
          .attr("decoding", "async")
          .attr("draggable", "false")
          .attr("class", "absolute inset-0 h-full w-full object-cover")
          .style(first)
          .onMount(motion(imgMotion)),
        image.status === "error"
          ? h.div
            .attr("aria-hidden", "true")
            .attr("class", "absolute inset-0 grid place-items-center bg-card text-muted-foreground/70")
            .style({ opacity: "0" })
            .onMount(motion(errorMotion))
            .children(
              h.svg
                .attrs({ width: "22", height: "22", viewBox: "0 0 256 256", fill: "currentColor" })
                .children(h.path.attr("d", errorIcon))
            )
          : null
      )
    }
  })
}
