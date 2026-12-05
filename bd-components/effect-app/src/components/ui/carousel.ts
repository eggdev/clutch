import EmblaCarousel, { type EmblaCarouselType, type EmblaPluginType } from "embla-carousel"
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Carousel: embla-carousel based
//
// `embla-carousel-react` is `embla-carousel` plus a ref callback and a bit of
// state. The vanilla engine runs in a Mount on the viewport: it takes the same
// options (with `axis` from the orientation) and plugins, reports
// `canScrollPrev` / `canScrollNext` on `select` and `reInit`, and takes the
// arrow keys on the whole carousel (capture phase, like `onKeyDownCapture`).
// The previous and next buttons count their clicks in the model and the Mount
// scrolls by the difference, so the component never holds the engine.
//
// A Mount's args are data, not functions, so the values that are not data (the
// options with function values such as `watchDrag`, the plugins, `setApi`) live
// in a module registry keyed by the carousel's id. The view writes the latest
// ones on every render; the Mount reads them when it creates the engine and
// when a revision counter in its args changes. The revision moves exactly when
// `embla-carousel-react` would `reInit`: `areOptionsEqual` / `arePluginsEqual`
// (functions compare by their source text) say the options or plugins differ.
// `setApi` is called with the engine after it is created, and again whenever
// the callback's identity changes, as the original's `useEffect([api, setApi])`.

export type CarouselOrientation = "horizontal" | "vertical"

/** `embla-carousel`'s options, function values included (`watchDrag`, `watchResize`, ...). */
export type CarouselOptions = NonNullable<Parameters<typeof EmblaCarousel>[1]>

/** `embla-carousel-react`'s `CarouselApi`: the engine's API. */
export type CarouselApi = EmblaCarouselType

export type CarouselPlugin = EmblaPluginType

// `embla-carousel-reactive-utils`, as the hook uses it to decide on a `reInit`.
const isObject = (subject: unknown) => Object.prototype.toString.call(subject) === "[object Object]"
const isRecord = (subject: unknown) => isObject(subject) || Array.isArray(subject)
const areOptionsEqual = (optionsA: any, optionsB: any): boolean => {
  const optionsAKeys = Object.keys(optionsA)
  const optionsBKeys = Object.keys(optionsB)
  if (optionsAKeys.length !== optionsBKeys.length) return false
  const breakpointsA = JSON.stringify(Object.keys(optionsA.breakpoints || {}))
  const breakpointsB = JSON.stringify(Object.keys(optionsB.breakpoints || {}))
  if (breakpointsA !== breakpointsB) return false
  return optionsAKeys.every((key) => {
    const valueA = optionsA[key]
    const valueB = optionsB[key]
    if (typeof valueA === "function") return `${valueA}` === `${valueB}`
    if (!isRecord(valueA) || !isRecord(valueB)) return valueA === valueB
    return areOptionsEqual(valueA, valueB)
  })
}
const sortAndMapPluginToOptions = (plugins: ReadonlyArray<CarouselPlugin>) =>
  plugins.concat().sort((a, b) => (a.name > b.name ? 1 : -1)).map((plugin) => plugin.options)
const arePluginsEqual = (pluginsA: ReadonlyArray<CarouselPlugin>, pluginsB: ReadonlyArray<CarouselPlugin>) => {
  if (pluginsA.length !== pluginsB.length) return false
  const optionsA = sortAndMapPluginToOptions(pluginsA)
  const optionsB = sortAndMapPluginToOptions(pluginsB)
  return optionsA.every((optionA, index) => areOptionsEqual(optionA, optionsB[index]))
}

interface Runtime {
  /** `{ ...opts, axis }`, as stored by the hook: replaced only when `areOptionsEqual` says it differs. */
  options: CarouselOptions
  plugins: ReadonlyArray<CarouselPlugin>
  setApi: ((api: CarouselApi) => void) | undefined
  /** Moves when the stored options or plugins change: the Mount `reInit`s. */
  rev: number
  /** Moves when `setApi`'s identity changes: the Mount calls it again. */
  apiRev: number
}

const runtimes = new Map<string, Runtime>()

const register = (
  uid: string,
  merged: CarouselOptions,
  plugins: ReadonlyArray<CarouselPlugin>,
  setApi: ((api: CarouselApi) => void) | undefined
): Runtime => {
  const previous = runtimes.get(uid)
  if (previous === undefined) {
    const created: Runtime = { options: merged, plugins, setApi, rev: 0, apiRev: 0 }
    runtimes.set(uid, created)
    return created
  }
  if (!areOptionsEqual(previous.options, merged)) {
    previous.options = merged
    previous.rev++
  }
  if (!arePluginsEqual(previous.plugins, plugins)) {
    previous.plugins = plugins
    previous.rev++
  }
  if (previous.setApi !== setApi) {
    previous.setApi = setApi
    previous.apiRev++
  }
  return previous
}

const CarouselMessage = UiSchema.TaggedEnum({
  Synced: {
    canPrev: Schema.Boolean,
    canNext: Schema.Boolean,
    index: Schema.Number,
    count: Schema.Number
  },
  ScrolledPrev: {},
  ScrolledNext: {}
})

const CarouselEvents = UiSchema.TaggedEnum({
  /** The engine's selected snap and the snap count: on mount, `select` and `reInit`. */
  Selected: { index: Schema.Number, count: Schema.Number }
})

const Embla = Mount.makeStream(
  "CarouselEmbla",
  {
    args: {
      uid: Schema.String,
      orientation: Schema.Literals(["horizontal", "vertical"]),
      rev: Schema.Number,
      apiRev: Schema.Number,
      prev: Schema.Number,
      next: Schema.Number
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<typeof CarouselMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const runtime = () => runtimes.get(args.uid)!
        let orientation = args.orientation
        let rev = args.rev
        let apiRev = args.apiRev
        let prev = args.prev
        let next = args.next
        const api = yield* Effect.acquireRelease(
          Effect.sync(() => EmblaCarousel(node, runtime().options, [...runtime().plugins])),
          (api) =>
            Effect.sync(() => {
              api.destroy()
              runtimes.delete(args.uid)
            })
        )
        const sync = () =>
          Queue.offerUnsafe(
            queue,
            CarouselMessage.Synced({
              canPrev: api.canScrollPrev(),
              canNext: api.canScrollNext(),
              index: api.selectedScrollSnap(),
              count: api.scrollSnapList().length
            })
          )
        // `useEffect(() => { setApi?.(api); api.on("reInit", update).on("select", update); update() })`
        runtime().setApi?.(api)
        api.on("reInit", sync).on("select", sync)
        sync()

        // `onKeyDownCapture` on the root: the capture phase of every key pressed inside the
        // carousel. The mount can run before the viewport is attached to the root, so the
        // root is found when the key arrives, from a capture listener on the document.
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const onKeyDown = (event: KeyboardEvent) => {
              const root = node.closest("[aria-roledescription='carousel']")
              if (root === null || !(event.target instanceof Node) || !root.contains(event.target)) return
              const prevKey = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp"
              const nextKey = orientation === "horizontal" ? "ArrowRight" : "ArrowDown"
              if (event.key === prevKey) {
                event.preventDefault()
                api.scrollPrev()
              } else if (event.key === nextKey) {
                event.preventDefault()
                api.scrollNext()
              }
            }
            document.addEventListener("keydown", onKeyDown, true)
            return onKeyDown
          }),
          (onKeyDown) => Effect.sync(() => document.removeEventListener("keydown", onKeyDown, true))
        )

        yield* Effect.forkScoped(
          Stream.runForEach(changes, (now) =>
            Effect.sync(() => {
              orientation = now.orientation
              if (now.rev !== rev) {
                rev = now.rev
                // `emblaApi.reInit(storedOptions.current, storedPlugins.current)`
                api.reInit(runtime().options, [...runtime().plugins])
              }
              if (now.apiRev !== apiRev) {
                apiRev = now.apiRev
                runtime().setApi?.(api)
              }
              for (; prev < now.prev; prev++) api.scrollPrev()
              for (; next < now.next; next++) api.scrollNext()
            })
          )
        )
      })
    )
)

const CarouselState = Html.component({
  name: "Carousel",
  model: Schema.Struct({
    canPrev: Schema.Boolean,
    canNext: Schema.Boolean,
    index: Schema.Number,
    count: Schema.Number,
    prevClicks: Schema.Number,
    nextClicks: Schema.Number
  }),
  message: CarouselMessage,
  events: CarouselEvents
}).make({
  init: () => ({ canPrev: false, canNext: false, index: 0, count: 0, prevClicks: 0, nextClicks: 0 }),
  update: {
    Synced: ($, { canPrev, canNext, index, count }) => {
      return $.evolve({ canPrev, canNext, index, count }).emit(CarouselEvents.Selected({ index, count }))
    },
    ScrolledPrev: ($) => $.evolve({ prevClicks: $.model.prevClicks + 1 }),
    ScrolledNext: ($) => $.evolve({ nextClicks: $.model.nextClicks + 1 })
  },
  parts: (p, model) => ({
    canPrev: model.canPrev,
    canNext: model.canNext,
    prevClicks: model.prevClicks,
    nextClicks: model.nextClicks,
    /** The viewport: runs the engine. */
    viewport: p.part(
      "div",
      (
        b,
        config: {
          readonly uid: string
          readonly orientation: CarouselOrientation
          readonly rev: number
          readonly apiRev: number
        }
      ) => b.onMount(Embla({ ...config, prev: model.prevClicks, next: model.nextClicks }))
    ),
    previous: p.part("button", (b) => b.on("click", CarouselMessage.ScrolledPrev())),
    next: p.part("button", (b) => b.on("click", CarouselMessage.ScrolledNext()))
  })
})

export interface CarouselOptionsProps<M, C> {
  /** Tells two carousels in one view apart. */
  readonly key?: string | undefined
  readonly orientation?: CarouselOrientation | undefined
  /** `embla-carousel` options, such as `{ align: "start", loop: true }` or `{ watchDrag: () => false }`. */
  readonly opts?: CarouselOptions | undefined
  /** `embla-carousel` plugins, such as `Autoplay()`. */
  readonly plugins?: ReadonlyArray<CarouselPlugin> | undefined
  /**
   * Called with the engine's API once it exists (and again if this callback
   * changes identity), as the original's `setApi`.
   */
  readonly setApi?: ((api: CarouselApi) => void) | undefined
  /**
   * A message when the engine reports its selected snap: on mount, `select`
   * and `reInit`. The message side of `api.on("select", ...)`.
   */
  readonly onSelect?: ((selected: { readonly index: number; readonly count: number }) => M | undefined) | undefined
  readonly className?: string | undefined
  /** The carousel's content, built from the parts. */
  readonly view: (carousel: CarouselParts<M>) => C
}

export interface CarouselPartOptions {
  readonly className?: string | undefined
}

export interface CarouselButtonOptions extends CarouselPartOptions {
  readonly variant?: "default" | "secondary" | "outline" | "ghost" | "destructive" | "link" | null | undefined
  readonly size?: "sm" | "default" | "lg" | "icon" | "icon-sm" | null | undefined
}

type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type ButtonEl<M> = ReturnType<Html.H<M>["button"]["attr"]>

export interface CarouselParts<M> {
  /** `<CarouselContent>`: chain the items as its children. */
  readonly content: (options?: CarouselPartOptions) => Div<M>
  /** `<CarouselItem>`: a slide; chain its children. */
  readonly item: (options?: CarouselPartOptions) => Div<M>
  /** `<CarouselPrevious>`. */
  readonly previous: (options?: CarouselButtonOptions) => ButtonEl<M>
  /** `<CarouselNext>`. */
  readonly next: (options?: CarouselButtonOptions) => ButtonEl<M>
}

/**
 * `<Carousel>`: a region of slides moved by buttons, arrow keys and drags.
 *
 * ```ts
 * Carousel(h, {
 *   key: "photos",
 *   className: "w-full max-w-xs",
 *   view: (c) => [
 *     c.content().children(slides.map((s) => c.item().key(s).children(s))),
 *     c.previous(),
 *     c.next()
 *   ]
 * })
 * ```
 */
const Carousel = <M, C>(h: Html.H<M>, options: CarouselOptionsProps<M, C>) => {
  const orientation = options.orientation ?? "horizontal"
  // `useEmblaCarousel({ ...opts, axis }, plugins)`
  const runtime = register(
    h.id("carousel", options.key ?? ""),
    { ...options.opts, axis: orientation === "horizontal" ? "x" : "y" },
    options.plugins ?? [],
    options.setApi
  )
  const uid = h.id("carousel", options.key ?? "")
  const { rev, apiRev } = runtime
  return CarouselState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    ...(options.onSelect === undefined
      ? {}
      : { onEmit: { Selected: ({ index, count }: { index: number; count: number }) => options.onSelect!({ index, count }) } }),
    view: (carousel) => {
      const parts: CarouselParts<M> = {
        content: (partOptions = {}) =>
          h.div
            .attr(
              "class",
              cn("flex", orientation === "horizontal" ? "-ml-4" : "-mt-4 flex-col", partOptions.className)
            )
            .forward((inner: any) =>
              carousel
                .viewport(h.div.attr("class", "overflow-hidden"), { uid, orientation, rev, apiRev })
                .children(inner)
            ) as any,
        item: (partOptions = {}) =>
          h.div
            .attr("role", "group")
            .attr("aria-roledescription", "slide")
            .attr(
              "class",
              cn(
                "min-w-0 shrink-0 grow-0 basis-full",
                orientation === "horizontal" ? "pl-4" : "pt-4",
                partOptions.className
              )
            ),
        previous: ({ className, variant = "secondary", size = "icon" } = {}) =>
          carousel
            .previous(
              Button(h, {
                variant,
                size,
                className: cn("absolute left-3 top-1/2 -translate-y-1/2", className),
                disabled: !carousel.canPrev
              })
            )
            .children(Icon(h, ChevronLeft, { className: "h-4 w-4" }), h.span.attr("class", "sr-only").children("Previous slide")) as any,
        next: ({ className, variant = "secondary", size = "icon" } = {}) =>
          carousel
            .next(
              Button(h, {
                variant,
                size,
                className: cn("absolute right-3 top-1/2 -translate-y-1/2", className),
                disabled: !carousel.canNext
              })
            )
            .children(Icon(h, ChevronRight, { className: "h-4 w-4" }), h.span.attr("class", "sr-only").children("Next slide")) as any
      }
      return h.div
        .attr("class", cn("relative", options.className))
        .attr("role", "region")
        .attr("aria-roledescription", "carousel")
        .children(options.view(parts) as any)
    }
  })
}

export { Carousel }
