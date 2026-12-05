import { cva, type VariantProps } from "class-variance-authority"
import { Schema } from "effect"
import { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Dialog as KitDialog, DialogModal } from "effect/ui/kit"

import { Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { modalContent, openState, stateAttrs } from "./_overlay"

/**
 * The sheet's state: Radix's `Dialog` under another name, with controllable
 * `open` / `defaultOpen`.
 */
export const SheetState = openState({
  name: "SheetState",
  kit: KitDialog,
  props: {
    modal: Schema.optional(DialogModal),
    forceRenderBackdrop: Schema.optional(Schema.Boolean),
    finalFocus: Schema.optional(Schema.Boolean),
    initialFocus: Schema.optional(Schema.Boolean)
  }
})

type KitParts = Parameters<Parameters<typeof SheetState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>

const overlayClass =
  "fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-base"

const sheetVariants = cva(
  "fixed z-50 gap-4 bg-background p-6 shadow-lg transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out duration-base",
  {
    variants: {
      side: {
        top: "inset-x-0 top-0 border-b data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top",
        bottom:
          "inset-x-0 bottom-0 border-t data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
        left: "inset-y-0 left-0 h-full w-3/4 border-r data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left sm:max-w-sm",
        right:
          "inset-y-0 right-0 h-full w-3/4  border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:max-w-sm"
      }
    },
    defaultVariants: { side: "right" }
  }
)

const closeClass =
  "absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary"

export interface SheetParts<M> {
  readonly open: boolean
  /** `<SheetTrigger>`: pass the button builder (`asChild`), `h.button` when left out. */
  readonly trigger: (element?: Button<M>) => Button<M>
  /** `<SheetContent side>`: the portal, overlay and panel with its close button. Chain the children. */
  readonly content: (options?: ClassOption & VariantProps<typeof sheetVariants>) => Div<M> | undefined
  readonly title: (options?: ClassOption) => ReturnType<Html.H<M>["h2"]["attr"]>
  readonly description: (options?: ClassOption) => ReturnType<Html.H<M>["p"]["attr"]>
  /** `<SheetClose>`: pass the button builder (`asChild`), `h.button` when left out. */
  readonly close: (element?: Button<M>) => Button<M>
}

export interface SheetOptions<M, C> {
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly modal?: boolean | "trap-focus" | undefined
  readonly view: (sheet: SheetParts<M>) => C
}

/** Radix `Dialog` as shadcn's `Sheet`: a dialog that slides in from a side. */
const Sheet = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: SheetOptions<M, C>) =>
  SheetState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      forceRenderBackdrop: true,
      finalFocus: false,
      initialFocus: false,
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      ...(options.modal === undefined ? {} : { modal: options.modal })
    } as any,
    onEmit: { OpenChanged: ({ open }: { open: boolean }) => options.onOpenChange?.(open) },
    view: (parts: KitParts) => options.view(styledParts(h, parts))
  } as any)

const styledParts = <M>(h: Html.H<M>, parts: KitParts): SheetParts<M> => {
  const open = parts.open
  return {
    open,
    trigger: (element) =>
      stateAttrs((parts.trigger((element ?? h.button) as any) as any).attr("type", "button"), open) as any,
    content: (options = {}) =>
      modalContent(h, parts, {
        overlayClass,
        popupClass: cn(sheetVariants({ side: options.side }), options.className),
        close: () =>
          (parts.close(h.button.attr("class", closeClass)) as any)
            .children(Icon(h, X, { className: "h-4 w-4" }), h.span.class("sr-only").children("Close"))
      }),
    title: (options = {}) =>
      parts.title(h.h2.attr("class", cn("text-lg font-semibold text-foreground", options.className))) as any,
    description: (options = {}) =>
      parts.description(h.p.attr("class", cn("text-sm text-muted-foreground", options.className))) as any,
    close: (element) => parts.close((element ?? h.button) as any) as any
  }
}

/** `<SheetHeader>`. */
const SheetHeader = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("flex flex-col space-y-2 text-center sm:text-left", options.className))

/** `<SheetFooter>`. */
const SheetFooter = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", options.className))

export { Sheet, SheetFooter, SheetHeader, sheetVariants }
