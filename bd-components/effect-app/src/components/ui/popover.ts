import { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Popover as KitPopover, PopoverProps } from "effect/ui/kit"

import { cn } from "@/lib/utils"
import { openState, popperContent, popperDefaults, stateAttrs, type PopperOptions } from "./_overlay"

/**
 * The popover's state: Radix's controllable `open` over the kit's popover.
 */
export const PopoverState = openState({
  name: "PopoverState",
  kit: KitPopover,
  props: PopoverProps.fields
})

type KitParts = Parameters<Parameters<typeof PopoverState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>

const contentClass =
  "origin-(--radix-popover-content-transform-origin) z-50 w-72 rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 duration-base"

export interface TriggerOptions {
  /**
   * The native `disabled` of the button, as `<Button disabled>` through Radix's
   * `asChild`: the trigger takes no press, and no `data-disabled` is written
   * (Radix's trigger has none; the kit's `disabled` option would add one).
   */
  readonly disabled?: boolean | undefined
}

export interface PopoverParts<M> {
  readonly open: boolean
  /**
   * `<PopoverTrigger>`: pass the button builder (`asChild`/`render`),
   * `h.button` when left out. Chain its children.
   */
  readonly trigger: (element?: Button<M>, options?: TriggerOptions) => Button<M>
  /**
   * `<PopoverContent>`: the portal, the positioner (Radix's popper wrapper)
   * and the popup. Chain the popup's children. `undefined` while closed. The
   * `side`, `align` and `sideOffset` Radix takes here are options of `Popover`.
   */
  readonly content: (options?: ClassOption) => Div<M> | undefined
}

export interface PopoverOptions<M, C> extends PopperOptions {
  /** Tells two popovers in one view apart. */
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly modal?: boolean | "trap-focus" | undefined
  readonly view: (popover: PopoverParts<M>) => C
}

/**
 * Radix `Popover` as shadcn styles it, placed by the kit's `Positioning` with
 * Radix's defaults (`side: "bottom"`, `align: "center"`, `sideOffset: 4`, fixed
 * positioning, flip and shift without collision padding).
 *
 * `side`, `align`, `sideOffset`, `alignOffset` and the other collision options
 * are `PopoverContent` props in Radix; the kit places the popup from the
 * popover's props, so they are given to `Popover` here.
 */
const Popover = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: PopoverOptions<M, C>) => {
  const { key, defaultOpen, open, onOpenChange, modal, view, ...position } = options
  return PopoverState(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      ...popperDefaults,
      sideOffset: 4,
      finalFocus: false,
      initialFocus: false,
      ...(open === undefined ? {} : { open }),
      ...(defaultOpen === undefined ? {} : { defaultOpen }),
      ...(modal === undefined ? {} : { modal }),
      ...position
    } as any,
    onEmit: { OpenChanged: ({ open }: { open: boolean }) => onOpenChange?.(open) },
    view: (parts: KitParts) => view(styledParts(h, parts))
  } as any)
}

const styledParts = <M>(h: Html.H<M>, parts: KitParts): PopoverParts<M> => {
  const open = parts.open
  return {
    open,
    trigger: (element, options) => {
      const base = (element ?? h.button) as any
      const trigger = (parts.trigger({ element: base }) as any).attr("type", "button")
      // The kit writes `disabled` from its own option, and with it `data-disabled`;
      // Radix's trigger takes the native `disabled` of `<Button disabled>` alone.
      return stateAttrs(options?.disabled === true ? trigger.disabled(true).attr("data-disabled", undefined) : trigger, open) as any
    },
    content: (options = {}) =>
      popperContent(h, parts, {
        name: "popover",
        popupClass: cn(contentClass, options.className),
        // Radix's non-modal popover gives focus back to the trigger, unless the
        // user interacted outside.
        returnFocus: parts.reason !== "outside-press" && parts.reason !== "focus-out",
        focusIn: true
      })
  }
}

export { Popover }
