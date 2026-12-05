import { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Collapsible as KitCollapsible, CollapsibleProps } from "effect/ui/kit"

import { openState, stateAttrs } from "./_overlay"

/**
 * The collapsible's state: Radix's controllable `open` over the kit's
 * collapsible.
 */
export const CollapsibleState = openState({
  name: "CollapsibleState",
  kit: KitCollapsible,
  props: CollapsibleProps.fields
})

type KitParts = Parameters<Parameters<typeof CollapsibleState>[1]["view"]>[0]
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>

// Radix writes the content's measured size as these, and the animation
// utilities (`animate-collapsible-down`) read them. The kit measures the same
// while the panel opens and closes, as `--collapsible-panel-height`.
const sizeVars =
  "--radix-collapsible-content-width:var(--collapsible-panel-width);--radix-collapsible-content-height:var(--collapsible-panel-height)"

// The kit measures the panel in a first frame with its animation off, so a
// panel that opens would show at full height for one frame before its
// `animate-collapsible-down` starts from 0. Radix measures before paint. Keep
// the panel at 0 through that frame, which is the animation's first frame.
const startingClass = "data-[starting-style]:h-0 data-[starting-style]:overflow-hidden"

export interface CollapsibleParts<M> {
  readonly open: boolean
  readonly disabled: boolean
  /** `<Collapsible>`'s element, `h.div` when left out. Chain its class and children. */
  readonly root: (element?: Div<M>) => Div<M>
  /** `<CollapsibleTrigger>`: pass the button builder (`asChild`), `h.button` when left out. */
  readonly trigger: (element?: Button<M>) => Button<M>
  /**
   * `<CollapsibleContent>`: chain its class and children. Like Radix's, it
   * stays in the page, `hidden`, once closed and its exit animation is over.
   */
  readonly content: (element?: Div<M>) => Div<M>
}

export interface CollapsibleOptions<M, C> {
  /** Tells two collapsibles in one view apart. */
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  readonly view: (collapsible: CollapsibleParts<M>) => C
}

/**
 * Radix `Collapsible`: `Collapsible` is the root, `trigger` and `content` the
 * other two parts.
 *
 * ```ts
 * Collapsible(h, {
 *   key: "repos",
 *   view: (c) =>
 *     c.root().class("w-[350px] space-y-2").children(
 *       c.trigger(Button(h, { variant: "ghost", size: "sm" })).children("Toggle"),
 *       c.content()?.class("space-y-2 overflow-hidden data-[state=open]:animate-collapsible-down ...").children(...)
 *     )
 * })
 * ```
 */
const Collapsible = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: CollapsibleOptions<M, C>) =>
  CollapsibleState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      keepMounted: true,
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled })
    } as any,
    onEmit: { OpenChanged: ({ open }: { open: boolean }) => options.onOpenChange?.(open) },
    view: (parts: KitParts) => options.view(styledParts(h, parts))
  } as any)

const styledParts = <M>(h: Html.H<M>, parts: KitParts): CollapsibleParts<M> => {
  const open = parts.open
  return {
    open,
    disabled: parts.disabled,
    root: (element) => stateAttrs((parts.root((element ?? h.div) as any) as any), open) as any,
    trigger: (element) => stateAttrs((parts.trigger((element ?? h.button) as any) as any), open) as any,
    content: (element) =>
      stateAttrs(parts.panel(((element ?? h.div) as any).attr("style", sizeVars).class(startingClass)) as any, open).attr(
        "inert",
        undefined
      ) as any
  }
}

export { Collapsible }
