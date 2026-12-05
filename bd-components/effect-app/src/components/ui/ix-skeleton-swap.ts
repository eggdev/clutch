import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, Presence, presence, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"

const CROSSFADE = {
  type: "spring",
  stiffness: 260,
  damping: 34,
  mass: 0.8
} as const

const WIDTHS = [100, 93, 97, 88, 95, 91] as const

function widthFor(index: number, total: number) {
  if (total > 1 && index === total - 1) return 62
  return WIDTHS[(index * 7 + 3) % WIDTHS.length]
}

export type UseSkeletonSwapOptions = {
  ready: boolean
  delay?: number
  minVisible?: number
}

const SwapMessage = UiSchema.TaggedEnum({
  /** The wait before showing the skeleton, or before hiding it, is over. */
  Fired: { show: Schema.Boolean },
  Scrollable: { value: Schema.Boolean }
})

/**
 * `useSkeletonSwap`'s timers, and the shell's overflow check, in one mount.
 * `ms` below zero means no timer; `show` says which one runs.
 */
const Shell = behavior(
  "IxSkeletonSwapShell",
  { ms: Schema.Number, show: Schema.Boolean, token: Schema.String },
  ({ node, args, send }) => {
    const check = () => send(SwapMessage.Scrollable({ value: node.scrollHeight - node.clientHeight > 1 }) as never)
    check()
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(check)
    observer?.observe(node)
    const inner = node.firstElementChild
    if (inner) observer?.observe(inner)
    const timer = args.ms < 0 ? undefined : setTimeout(() => send(SwapMessage.Fired({ show: args.show }) as never), args.ms)
    return () => {
      observer?.disconnect()
      if (timer !== undefined) clearTimeout(timer)
    }
  }
)

/**
 * `useSkeletonSwap`: whether to show the skeleton. It appears `delay` ms
 * after loading starts (so quick loads never flash it) and, once shown,
 * stays at least `minVisible` ms. The component holds the state and the
 * timers; read `skeleton` and `busy` in the `view` of `SkeletonSwapState`.
 */
export const SkeletonSwapState = Html.component({
  name: "IxSkeletonSwap",
  props: Schema.Struct({
    ready: Schema.Boolean,
    delay: Schema.Number,
    minVisible: Schema.Number
  }),
  model: Schema.Struct({
    visible: Schema.Boolean,
    shownAt: Schema.Number,
    scrollable: Schema.Boolean
  }),
  message: SwapMessage
}).make({
  init: () => ({ visible: false, shownAt: 0, scrollable: false }),
  update: {
    Fired: ($, { show }) =>
      show
        ? $.model.visible ? $.model : $.evolve({ visible: true, shownAt: performance.now() })
        : $.model.visible ? $.evolve({ visible: false }) : $.model,
    Scrollable: ($, { value }) => ($.model.scrollable === value ? $.model : $.evolve({ scrollable: value }))
  },
  parts: (p, model) => {
    const { ready, delay, minVisible } = p.props
    // Not ready and not shown yet: wait `delay`. Ready while shown: wait out `minVisible`.
    const timer = !ready && !model.visible
      ? { ms: delay, show: true, token: "show" }
      : ready && model.visible
      ? { ms: Math.max(0, minVisible - (performance.now() - model.shownAt)), show: false, token: "hide" }
      : { ms: -1, show: false, token: "none" }
    return {
      showSkeleton: model.visible,
      busy: !ready,
      scrollable: model.scrollable,
      /** Apply to the outer shell: it runs the timers and checks the overflow. */
      shell: p.part((b: any) => b.onMount(Shell(timer)))
    }
  }
})

export interface SkeletonSwapOptions {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly ready: boolean
  readonly children: any
  readonly lines?: number | undefined
  readonly lineHeight?: number | undefined
  readonly barHeight?: number | undefined
  readonly reserve?: number | undefined
  readonly delay?: number | undefined
  readonly minVisible?: number | undefined
  readonly label?: string | undefined
  readonly skeleton?: any
  readonly className?: string | undefined
}

/** Content that replaces a skeleton of the same height, without a layout shift. */
export const SkeletonSwap = <M>(h: Html.H<M>, options: SkeletonSwapOptions) => {
  const {
    key,
    ready,
    children,
    lines = 3,
    lineHeight = 21,
    barHeight = 9,
    reserve,
    delay = 120,
    minVisible = 380,
    label,
    skeleton,
    className = ""
  } = options
  const uid = h.id("skeleton-swap", key)
  const reduced = reducedMotion()
  const box = reserve ?? lines * lineHeight

  return SkeletonSwapState(h, {
    key,
    props: { ready, delay, minVisible },
    view: (s: any) => {
      const show: boolean = s.showSkeleton
      const body = {
        initial: false as const,
        animate: reduced
          ? { opacity: show ? 0 : 1 }
          : { opacity: show ? 0 : 1, scale: show ? 0.99 : 1, filter: show ? "blur(4px)" : "blur(0px)" },
        transition: reduced ? { duration: 0 } : CROSSFADE
      }
      return s
        .shell(
          h.div
            .attr("aria-busy", String(!ready) as "true" | "false")
            .attr("aria-label", label)
            .attr("tabindex", s.scrollable ? "0" : undefined)
            .style({ height: `${box}px` })
            .attr(
              "class",
              cn("relative grid overflow-y-auto overscroll-contain text-foreground", className)
            )
        )
        .children(
          h.div
            .key("body")
            .attr("class", "col-start-1 row-start-1 min-w-0")
            .style({
              ...freeze(uid, "body", () => firstStyle(body)),
              transformOrigin: "top left",
              pointerEvents: show ? "none" : undefined
            })
            .onMount(motion(body))
            .children(children),
          Presence(h as any, {
            key: `${uid}-skeleton`,
            props: presence({
              present: show,
              initial: reduced ? { opacity: 1 } : { opacity: 0 },
              animate: { opacity: 1 },
              exit: reduced ? { opacity: 0 } : { opacity: 0, filter: "blur(3px)" },
              transition: reduced ? { duration: 0 } : CROSSFADE
            }),
            view: (p: any) =>
              p
                .element(
                  h.div
                    .attr("aria-hidden", "true")
                    .attr("class", "pointer-events-none col-start-1 row-start-1 w-full self-start")
                )
                ?.children(
                  skeleton ??
                    h.div.attr("class", "w-full").children(
                      Array.from({ length: lines }, (_, i) =>
                        h.div
                          .key(`${uid}-line-${i}`)
                          .attr("class", "flex items-center")
                          .style({ height: `${lineHeight}px` })
                          .children(
                            h.div
                              .attr("class", "rounded-sm bg-muted")
                              .style({ height: `${barHeight}px`, width: `${widthFor(i, lines)}%` })
                          ))
                    )
                )
          } as any) as any,
          label
            ? h.span.key("status").attr("role", "status").attr("class", "sr-only").children(ready ? `${label} loaded` : "")
            : ""
        )
    }
  } as any)
}
