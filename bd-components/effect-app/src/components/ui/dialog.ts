import { Schema } from "effect"
import { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Dialog as KitDialog, DialogModal } from "effect/ui/kit"

import { Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { modalContent, openState, stateAttrs } from "./_overlay"

// -----------------------------------------------------------------------------
// State: Radix's controllable `open` over the kit's controlled dialog
// -----------------------------------------------------------------------------

/**
 * The dialog's state. Uncontrolled with `defaultOpen`, or controlled with
 * `open` and the `OpenChanged` event, like Radix's `Dialog.Root`.
 */
export const DialogState = openState({
  name: "DialogState",
  kit: KitDialog,
  props: {
    modal: Schema.optional(DialogModal),
    disablePointerDismissal: Schema.optional(Schema.Boolean),
    forceRenderBackdrop: Schema.optional(Schema.Boolean),
    finalFocus: Schema.optional(Schema.Boolean),
    initialFocus: Schema.optional(Schema.Boolean)
  }
})

type KitParts = Parameters<Parameters<typeof DialogState>[1]["view"]>[0]

type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>

export interface DialogParts<M> {
  /** Whether the dialog is open. */
  readonly open: boolean
  /**
   * `<DialogTrigger>`. Pass the button builder (`asChild`), such as
   * `Button(h, { variant: "outline" })`; `h.button` when left out. Chain its children.
   */
  readonly trigger: (element?: Button<M>) => Button<M>
  /**
   * `<DialogContent>`: the portal, the overlay and the popup with its close
   * button. Chain the popup's children. `undefined` while the dialog is closed
   * (and its exit animation is over).
   */
  readonly content: (options?: ClassOption & { readonly showCloseButton?: boolean | undefined }) => Div<M> | undefined
  /** `<DialogTitle>`. */
  readonly title: (options?: ClassOption) => ReturnType<Html.H<M>["h2"]["attr"]>
  /** `<DialogDescription>`. */
  readonly description: (options?: ClassOption) => ReturnType<Html.H<M>["p"]["attr"]>
  /**
   * `<DialogClose>`. Pass the button builder (`asChild`/`render`), or leave
   * it out for a plain `<button>`. Chain its children.
   */
  readonly close: (element?: Button<M>) => Button<M>
}

export interface DialogOptions<M, C> {
  /** Tells two dialogs in one view apart. */
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly modal?: boolean | "trap-focus" | undefined
  readonly view: (dialog: DialogParts<M>) => C
}

/**
 * Radix `Dialog` as shadcn styles it.
 *
 * ```ts
 * Dialog(h, {
 *   key: "edit",
 *   view: (d) =>
 *     h.div(
 *       d.trigger(Button(h, { variant: "outline" })).children("Edit profile"),
 *       d.content()?.children(
 *         DialogHeader(h).children(d.title().children("Edit profile"), d.description().children("Make changes."))
 *       )
 *     )
 * })
 * ```
 */
const Dialog = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: DialogOptions<M, C>) =>
  DialogState(h, {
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

const overlayClass =
  "fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-base"

const contentClass =
  "fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-base data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg md:w-full"

const closeClass =
  "absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground"

const styledParts = <M>(h: Html.H<M>, parts: KitParts): DialogParts<M> => {
  const open = parts.open
  return {
    open,
    trigger: (element) =>
      stateAttrs((parts.trigger((element ?? h.button) as any) as any).attr("type", "button"), open) as any,
    content: (options = {}) => {
      const { className, showCloseButton = true } = options
      return modalContent(h, parts, {
        overlayClass,
        popupClass: cn(contentClass, className),
        close: showCloseButton
          ? () =>
            (parts.close(h.button.attr("class", closeClass)) as any).children(
              Icon(h, X, { className: "h-4 w-4" }),
              h.span.class("sr-only").children("Close")
            )
          : undefined
      })
    },
    title: (options = {}) =>
      parts.title(h.h2.attr("class", cn("text-lg font-semibold leading-none tracking-tight", options.className))) as any,
    description: (options = {}) =>
      parts.description(h.p.attr("class", cn("text-sm text-muted-foreground", options.className))) as any,
    close: (element) => parts.close((element ?? h.button) as any) as any
  }
}

/** `<DialogHeader>`. */
const DialogHeader = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("flex flex-col space-y-1.5 text-center sm:text-left", options.className))

/** `<DialogFooter>`. */
const DialogFooter = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", options.className))

/** `<DialogPanel>`. */
const DialogPanel = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("min-h-0", options.className))

export { Dialog, DialogFooter, DialogHeader, DialogPanel }
