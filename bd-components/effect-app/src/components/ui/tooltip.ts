import { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Tooltip as KitTooltip, TooltipProps, TooltipProvider as KitTooltipProvider } from "effect/ui/kit"

import { cn } from "@/lib/utils"
import { openState, popperDefaults, positionerBox, radixVars, type PopperOptions } from "./_overlay"

/**
 * The tooltip's state: Radix's controllable `open` over the kit's tooltip.
 */
export const TooltipState = openState({
  name: "TooltipState",
  kit: KitTooltip,
  props: TooltipProps.fields
})

type KitParts = Parameters<Parameters<typeof TooltipState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Trigger<M> = ReturnType<Html.H<M>["button"]["attr"]>

const contentClass =
  "origin-(--radix-tooltip-content-transform-origin) z-50 overflow-hidden rounded-md border bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"

/**
 * The kit hides a closed tooltip at once (its positioner is a manual
 * popover). Radix keeps it mounted until its exit animation ends
 * (`Presence`). Keeping the popover's `display` and `overlay` (top layer)
 * transitioning for the animation's length does the same: `exitMs` is that
 * length, measured from the content's own `animation-duration` and delay.
 */
const exitHold = (ms: number) => `transition:display ${ms}ms allow-discrete, overlay ${ms}ms allow-discrete`

/**
 * The kit's positioner is a manual popover, whose user-agent style paints it
 * `Canvas` (white in the light scheme). Radix's wrapper paints nothing, so
 * the box around the bubble (the arrow gap, the corners) must stay clear.
 */
const noPopoverPaint = "background:transparent"

export interface TooltipParts<M> {
  readonly open: boolean
  /**
   * `<TooltipTrigger>`: pass the element builder (`asChild`), `h.button` when
   * left out. Chain its children.
   */
  readonly trigger: (element?: Trigger<M>) => Trigger<M>
  /**
   * `<TooltipContent>`: the positioner and the popup (`role="tooltip"`).
   * Chain the popup's children. Always present: the kit hides it while closed.
   */
  readonly content: (options?: ClassOption) => Div<M>
}

export interface TooltipOptions<M, C> extends PopperOptions {
  /** Tells two tooltips in one view apart. */
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  /**
   * Milliseconds the pointer rests on the trigger before the tooltip opens.
   * The nearest `TooltipProvider`'s `delayDuration` by default, else 700.
   */
  readonly delayDuration?: number | undefined
  readonly disableHoverableContent?: boolean | undefined
  readonly view: (tooltip: TooltipParts<M>) => C
}

// The provider's `delayDuration`, for the tooltips drawn inside its view.
// React passes it through context; here the view runs in one synchronous call,
// so a dynamic binding does the same.
let providerDelay = 700

export interface TooltipProviderOptions<M, C> {
  /** Milliseconds before a tooltip opens, 700 like Radix. */
  readonly delayDuration?: number | undefined
  /** `delayDuration`'s alias, as the original shadcn provider has it. */
  readonly delay?: number | undefined
  /** After one tooltip closes, how long the next opens at once, 300 like Radix. */
  readonly skipDelayDuration?: number | undefined
  readonly view: () => C
}

/**
 * Radix `TooltipProvider`: the delay and the skip window of the tooltips
 * drawn in its `view`. Draws nothing of its own.
 */
const TooltipProvider = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: TooltipProviderOptions<M, C>) =>
  (KitTooltipProvider as any)(h, {
    props: { timeout: options.skipDelayDuration ?? 300 },
    view: () => {
      const previous = providerDelay
      providerDelay = options.delayDuration ?? options.delay ?? 700
      try {
        return options.view()
      } finally {
        providerDelay = previous
      }
    }
  })

/**
 * Radix `Tooltip` as shadcn styles it, placed by the kit's `Positioning` with
 * Radix's defaults (`side: "top"`, `sideOffset: 4`, fixed positioning, flip and
 * shift without collision padding). As in `Popover`, `side`, `align` and
 * `sideOffset` are options of `Tooltip`, not of the content.
 */
const Tooltip = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: TooltipOptions<M, C>) => {
  const {
    key,
    defaultOpen,
    open,
    onOpenChange,
    delayDuration = providerDelay,
    disableHoverableContent,
    view,
    ...position
  } = options
  return TooltipState(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      ...popperDefaults,
      side: "top",
      sideOffset: 4,
      delay: delayDuration,
      closeDelay: 0,
      refuseOpenWhileExiting: true,
      ...(disableHoverableContent === undefined ? {} : { disableHoverablePopup: disableHoverableContent }),
      ...(open === undefined ? {} : { open }),
      ...(defaultOpen === undefined ? {} : { defaultOpen }),
      ...position
    } as any,
    onEmit: { OpenChanged: ({ open }: { open: boolean }) => onOpenChange?.(open) },
    view: (parts: KitParts) => view(styledParts(h, parts, h.id("tooltip", key ?? "")))
  } as any)
}

const styledParts = <M>(h: Html.H<M>, parts: KitParts, contentId: string): TooltipParts<M> => {
  const open = parts.open
  // `data-instant` is `focus` when focus opened the tooltip and `delay` when a provider let it
  // skip its delay: what Radix calls `instant-open`. Read it from the popup the kit decorates.
  const instant = (parts.popup(h.div) as any).elementAttrs?.["data-instant"] as string | undefined
  const state = open ? (instant === "focus" || instant === "delay" ? "instant-open" : "delayed-open") : "closed"
  return {
    open,
    trigger: (element) =>
      (parts.trigger((element ?? h.button) as any) as any)
        .attr("data-state", state)
        .attr("aria-describedby", open ? contentId : undefined),
    content: (options = {}) =>
      parts
        .exitTracker(
          parts.popup(h.div.attr("class", cn(contentClass, options.className))) as any,
          { open, snap: true }
        )
        .attr("style", radixVars("tooltip", parts.side, parts.align))
        .forward((node: any) =>
          (parts.positioner(h.div.attr("style", `${positionerBox};${exitHold(parts.exitMs)};${noPopoverPaint}`)) as any).children(
            node.attrs({ id: contentId, role: "tooltip" }).attr("data-state", state)
          )
        )
  }
}

export { Tooltip, TooltipProvider }
