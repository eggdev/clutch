import { Schema } from "effect"
import { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Dialog as KitDialog } from "effect/ui/kit"

import { cn } from "@/lib/utils"
import { modalContent, openState, stateAttrs } from "./_overlay"
import { buttonVariants } from "./button"

/**
 * The alert dialog's state: the kit's `Dialog` as a modal that a press
 * outside does not dismiss, with controllable `open` / `defaultOpen`.
 */
export const AlertDialogState = openState({
  name: "AlertDialogState",
  kit: KitDialog,
  props: {
    forceRenderBackdrop: Schema.optional(Schema.Boolean),
    finalFocus: Schema.optional(Schema.Boolean),
    initialFocus: Schema.optional(Schema.Boolean),
    disablePointerDismissal: Schema.optional(Schema.Boolean),
    modal: Schema.optional(Schema.Boolean)
  }
})

type KitParts = Parameters<Parameters<typeof AlertDialogState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>

const overlayClass =
  "fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"

const contentClass =
  "fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-base data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg md:w-full"

export interface AlertDialogParts<M> {
  readonly open: boolean
  /** `<AlertDialogTrigger>`: pass the button builder (`asChild`), `h.button` when left out. */
  readonly trigger: (element?: Button<M>) => Button<M>
  /** `<AlertDialogContent>`: the portal, overlay and popup. Chain the children. */
  readonly content: (options?: ClassOption) => Div<M> | undefined
  readonly title: (options?: ClassOption) => ReturnType<Html.H<M>["h2"]["attr"]>
  readonly description: (options?: ClassOption) => ReturnType<Html.H<M>["p"]["attr"]>
  /** `<AlertDialogAction>`: a button that closes the dialog. */
  readonly action: (options?: ClassOption) => Button<M>
  /** `<AlertDialogCancel>`: a button that closes the dialog and takes focus when it opens. */
  readonly cancel: (options?: ClassOption) => Button<M>
}

export interface AlertDialogOptions<M, C> {
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly view: (dialog: AlertDialogParts<M>) => C
}

/**
 * Radix `AlertDialog` as shadcn styles it: a modal with `role="alertdialog"`,
 * no close button, no dismissal by a press outside, and focus on Cancel.
 */
const AlertDialog = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: AlertDialogOptions<M, C>) =>
  AlertDialogState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      modal: true,
      disablePointerDismissal: true,
      forceRenderBackdrop: true,
      finalFocus: false,
      initialFocus: false,
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen })
    } as any,
    onEmit: { OpenChanged: ({ open }: { open: boolean }) => options.onOpenChange?.(open) },
    view: (parts: KitParts) => options.view(styledParts(h, parts))
  } as any)

const styledParts = <M>(h: Html.H<M>, parts: KitParts): AlertDialogParts<M> => {
  const open = parts.open
  return {
    open,
    trigger: (element) =>
      stateAttrs((parts.trigger((element ?? h.button) as any) as any).attr("type", "button"), open) as any,
    content: (options = {}) =>
      modalContent(h, parts, {
        overlayClass,
        popupClass: cn(contentClass, options.className),
        role: "alertdialog"
      }),
    title: (options = {}) => parts.title(h.h2.attr("class", cn("text-lg font-semibold", options.className))) as any,
    description: (options = {}) =>
      parts.description(h.p.attr("class", cn("text-sm text-muted-foreground", options.className))) as any,
    action: (options = {}) =>
      parts.close(h.button.attr("class", cn(buttonVariants(), options.className))) as any,
    cancel: (options = {}) =>
      parts
        .close(h.button.attr("class", cn(buttonVariants({ variant: "outline" }), "mt-2 sm:mt-0", options.className)))
        .attr("data-radix-autofocus", "") as any
  }
}

/** `<AlertDialogHeader>`. */
const AlertDialogHeader = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("flex flex-col space-y-2 text-center sm:text-left", options.className))

/** `<AlertDialogFooter>`. */
const AlertDialogFooter = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", options.className))

export { AlertDialog, AlertDialogFooter, AlertDialogHeader }
