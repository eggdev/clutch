import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { behavior, freeze } from "./_motion-overlay"

const EASE = [0.23, 1, 0.32, 1] as const
const DISCLOSE = { type: "spring", stiffness: 190, damping: 30, mass: 1 } as const
const NUDGE = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const
const INSTANT = { duration: 0 } as const

export type BannerState = "open" | "folded" | "dismissed"

const BannerStateSchema = Schema.Literals(["open", "folded", "dismissed"])

const BannerMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Folded: {},
  Dismissed: {}
})

export const BannerEvents = UiSchema.TaggedEnum({
  StateChanged: { state: BannerStateSchema },
  Dismissed: {}
})

/**
 * Escape on the toggle button folds an open banner and stops there, so a
 * dialog around the banner does not also close. A native listener, because
 * the event must not reach the listeners above the button.
 */
const EscapeFold = behavior("IxBannerEscape", { open: Schema.Boolean }, ({ node, args, send }) => {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !args.open) return
    event.stopPropagation()
    send(BannerMessage.Folded())
  }
  node.addEventListener("keydown", onKeyDown)
  return () => node.removeEventListener("keydown", onKeyDown)
})

const BannerState_ = Html.component({
  name: "IxCollapsibleBanner",
  props: Schema.Struct({
    state: Schema.optional(BannerStateSchema),
    defaultState: BannerStateSchema
  }),
  model: Schema.Struct({ internal: BannerStateSchema }),
  message: BannerMessage,
  events: BannerEvents
}).make({
  init: ($) => ({ internal: $.props.defaultState }),
  update: {
    Toggled: ($) => {
      const current = $.props.state ?? $.model.internal
      const next: BannerState = current === "open" ? "folded" : "open"
      return $.evolve({ internal: next }).emit(BannerEvents.StateChanged({ state: next }))
    },
    Folded: ($) => $.evolve({ internal: "folded" }).emit(BannerEvents.StateChanged({ state: "folded" })),
    Dismissed: ($) =>
      $.evolve({ internal: "dismissed" })
        .emit(BannerEvents.StateChanged({ state: "dismissed" }))
        .emit(BannerEvents.Dismissed())
  },
  parts: (p, model) => {
    const state: BannerState = p.props.state ?? model.internal
    return {
      state,
      root: p.part((b: any) => b),
      toggle: p.part((b: any) =>
        b
          .on("click", BannerMessage.Toggled())
          .onMount(EscapeFold({ open: state === "open" }).pipe(Mount.map((message: unknown) => message)))
      ),
      dismiss: p.part((b: any) => b.on("click", BannerMessage.Dismissed()))
    }
  }
})

const svg = (h: any, size: number, ...children: Array<unknown>) =>
  h.svg
    .attrs({ width: `${size}`, height: `${size}`, viewBox: "0 0 256 256", fill: "none", "aria-hidden": "true" })
    .children(...children)

const stroke = { stroke: "currentColor", "stroke-width": "16" } as const
const round = { "stroke-linecap": "round", "stroke-linejoin": "round" } as const

const noticeGlyph = (h: any) =>
  svg(
    h,
    16,
    h.circle.attrs({ cx: "128", cy: "128", r: "96", ...stroke }),
    h.polyline.attrs({ points: "120 120 128 120 128 176 136 176", ...stroke, ...round }),
    h.circle.attrs({ cx: "124", cy: "84", r: "12", fill: "currentColor" })
  )

const caretDown = (h: any) => svg(h, 14, h.polyline.attrs({ points: "208 96 128 176 48 96", ...stroke, ...round }))

const closeGlyph = (h: any) =>
  svg(
    h,
    13,
    h.line.attrs({ x1: "200", y1: "56", x2: "56", y2: "200", ...stroke, "stroke-linecap": "round" }),
    h.line.attrs({ x1: "200", y1: "200", x2: "56", y2: "56", ...stroke, "stroke-linecap": "round" })
  )

export interface CollapsibleBannerOptions<M> {
  /** Tells two banners in one view apart. */
  readonly key?: string | undefined
  readonly title: any
  readonly description?: any
  readonly children?: any
  readonly action?: any
  readonly icon?: any
  readonly dismissible?: boolean | undefined
  readonly state?: BannerState | undefined
  readonly defaultState?: BannerState | undefined
  readonly onStateChange?: ((state: BannerState) => M | undefined) | undefined
  readonly onDismiss?: (() => M | undefined) | undefined
  readonly dismissLabel?: string | undefined
  readonly dismissedMessage?: string | undefined
  readonly className?: string | undefined
}

/**
 * A notice that folds to its title, expands again, and can be dismissed. The
 * height, opacity and offset spring as the original's do.
 */
export const CollapsibleBanner = <M>(h: Html.H<M>, options: CollapsibleBannerOptions<M>) => {
  const uid = h.id("ix-collapsible-banner", options.key)
  const bodyId = `${uid}-body`
  const titleId = `${uid}-title`
  const reduced = reducedMotion()
  const dismissible = options.dismissible ?? true
  const dismissLabel = options.dismissLabel ?? "Dismiss notice"
  const dismissedMessage = options.dismissedMessage ?? "Notice dismissed."
  const className = options.className ?? ""
  const hasBody = Boolean(options.description || options.children || options.action)
  const titleClass = "min-w-0 flex-1 truncate text-[0.8125rem] font-medium leading-5 text-foreground"
  return BannerState_(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.state === undefined ? {} : { state: options.state }),
      defaultState: options.defaultState ?? "open"
    },
    onEmit: {
      StateChanged: ({ state }: { state: BannerState }) => options.onStateChange?.(state),
      Dismissed: () => options.onDismiss?.()
    },
    view: (parts: any) => {
      const state: BannerState = parts.state
      const open = state === "open"
      const dismissed = state === "dismissed"
      const shell = {
        initial: false as const,
        animate: { height: dismissed ? 0 : "auto", opacity: dismissed ? 0 : 1 },
        transition: reduced ? INSTANT : { height: DISCLOSE, opacity: { duration: 0.14, ease: EASE } }
      }
      const caret = {
        initial: false as const,
        animate: { rotate: open ? 180 : 0 },
        transition: reduced ? INSTANT : NUDGE
      }
      const body = {
        initial: false as const,
        animate: { height: open ? "auto" : 0, opacity: open ? 1 : 0 },
        transition: reduced
          ? INSTANT
          : {
            height: DISCLOSE,
            opacity: { duration: 0.14, ease: EASE, delay: open ? 0.05 : 0 },
            y: DISCLOSE
          }
      }
      const nudge = {
        initial: false as const,
        animate: { y: open ? 0 : -6 },
        transition: reduced ? INSTANT : DISCLOSE
      }
      return parts.root(h.div.attr("class", "contents")).children(
        h.div
          .attr("class", "rounded-lg")
          .style({ overflow: "hidden", ...freeze(uid, "shell", () => firstStyle(shell)) })
          .onMount(motion(shell))
          .children(
            h.div
              .attr("role", "region")
              .attr("aria-labelledby", titleId)
              .attr("class", `rounded-lg border border-border bg-card text-card-foreground shadow-sm ${className}`)
              .children(
                h.div.attr("class", "flex items-center gap-2.5 p-2.5").children(
                  h.span
                    .attr("aria-hidden", "true")
                    .attr(
                      "class",
                      "grid size-[1.625rem] shrink-0 place-items-center rounded-md bg-muted text-muted-foreground"
                    )
                    .children((options.icon ?? noticeGlyph(h)) as any),
                  hasBody
                    ? parts.toggle(
                      h.button
                        .attr("type", "button")
                        .attr("aria-expanded", `${open}`)
                        .attr("aria-controls", bodyId)
                        .attr(
                          "class",
                          "group flex min-w-0 flex-1 items-center gap-2 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                        )
                    ).children(
                      h.span.attr("id", titleId).attr("class", titleClass).children(options.title as any),
                      h.span
                        .attr("aria-hidden", "true")
                        .attr(
                          "class",
                          "flex shrink-0 text-muted-foreground/70 group-hover:text-muted-foreground"
                        )
                        .style(freeze(uid, "caret", () => firstStyle(caret)))
                        .onMount(motion(caret))
                        .children(caretDown(h))
                    )
                    : h.span.attr("id", titleId).attr("class", titleClass).children(options.title as any),
                  dismissible
                    ? parts.dismiss(
                      h.button
                        .attr("type", "button")
                        .attr("aria-label", dismissLabel)
                        .attr(
                          "class",
                          "grid size-[1.625rem] shrink-0 place-items-center rounded-md text-muted-foreground/70 transition-colors duration-fast hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                        )
                    ).children(closeGlyph(h))
                    : null
                ),
                hasBody
                  ? h.div
                    .attr("id", bodyId)
                    .attr("inert", open ? undefined : "")
                    .style({ overflow: "hidden", ...freeze(uid, "body", () => firstStyle(body)) })
                    .onMount(motion(body))
                    .children(
                      h.div
                        .attr("class", "pb-2.5 pl-[2.875rem] pr-2.5")
                        .style(freeze(uid, "nudge", () => firstStyle(nudge)))
                        .onMount(motion(nudge))
                        .children(
                          options.description
                            ? h.p
                              .attr("class", "text-[0.7813rem] leading-relaxed text-muted-foreground")
                              .children(options.description as any)
                            : null,
                          (options.children ?? null) as any,
                          options.action ? h.div.attr("class", "mt-2").children(options.action as any) : null
                        )
                    )
                  : null
              )
          ),
        h.span
          .attr("role", "status")
          .attr("aria-live", "polite")
          .attr("class", "sr-only")
          .children(dismissed ? dismissedMessage : "")
      )
    }
  } as any)
}





