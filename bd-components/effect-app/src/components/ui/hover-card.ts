import { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { PreviewCard as KitPreviewCard, PreviewCardProps } from "effect/ui/kit"

import { cn } from "@/lib/utils"
import { openState, popperContent, popperDefaults, stateAttrs, type PopperOptions } from "./_overlay"

/**
 * The hover card's state: Radix's controllable `open` over the kit's preview
 * card.
 */
export const HoverCardState = openState({
  name: "HoverCardState",
  kit: KitPreviewCard,
  props: PreviewCardProps.fields
})

type KitParts = Parameters<Parameters<typeof HoverCardState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Anchor<M> = ReturnType<Html.H<M>["a"]["attr"]>

// Radix's hover card, as the original shadcn file styles it.
const contentClass = cn(
  "origin-(--radix-hover-card-content-transform-origin) z-50 w-64 rounded-[0.75rem] bg-popover p-4 text-popover-foreground shadow-[0_0.25rem_1rem_0_oklch(0_0_0/0.08),0_0_0_0.0625rem_oklch(0_0_0/0.06)] outline-none",
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
  "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
  "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2",
  "data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
)

export interface HoverCardParts<M> {
  readonly open: boolean
  /**
   * `<HoverCardTrigger>`: pass the element builder (`asChild`), `h.a` when
   * left out. Chain its children.
   */
  readonly trigger: (element?: Anchor<M>) => Anchor<M>
  /**
   * `<HoverCardContent>`: the positioner and the popup. Chain the popup's
   * children. `undefined` while closed and its exit animation is over.
   */
  readonly content: (options?: ClassOption) => Div<M> | undefined
}

export interface HoverCardOptions<M, C> extends PopperOptions {
  /** Tells two hover cards in one view apart. */
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  /** Milliseconds the pointer rests on the trigger before the card opens, 700 like Radix. */
  readonly openDelay?: number | undefined
  /** Milliseconds after the pointer leaves before the card closes, 300 like Radix. */
  readonly closeDelay?: number | undefined
  readonly view: (hoverCard: HoverCardParts<M>) => C
}

/**
 * Radix `HoverCard` as shadcn styles it, placed by the kit's `Positioning`
 * with Radix's defaults. As in `Popover`, `side`, `align`, `sideOffset` and the
 * collision options are options of `HoverCard`, not of the content.
 */
const HoverCard = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: HoverCardOptions<M, C>) => {
  const { key, defaultOpen, open, onOpenChange, openDelay = 700, closeDelay = 300, view, ...position } = options
  return HoverCardState(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      ...popperDefaults,
      sideOffset: 4,
      // Radix opens on every focus of the trigger, not only focus that shows a ring.
      focusOpenDelay: openDelay,
      focusCloseDelay: closeDelay,
      ...(open === undefined ? {} : { open }),
      ...(defaultOpen === undefined ? {} : { defaultOpen }),
      ...position
    } as any,
    onEmit: { OpenChanged: ({ open }: { open: boolean }) => onOpenChange?.(open) },
    view: (parts: KitParts) => view(styledParts(h, parts, openDelay, closeDelay))
  } as any)
}

const styledParts = <M>(h: Html.H<M>, parts: KitParts, delay: number, closeDelay: number): HoverCardParts<M> => {
  const open = parts.open
  return {
    open,
    trigger: (element) =>
      stateAttrs(parts.focusOpen(parts.trigger({ element: (element ?? h.a) as any, delay, closeDelay }) as any), open) as any,
    content: (options = {}) =>
      popperContent(h, parts, {
        name: "hover-card",
        popupClass: cn(contentClass, options.className),
        noTabindex: true
      })
  }
}

export { HoverCard }
