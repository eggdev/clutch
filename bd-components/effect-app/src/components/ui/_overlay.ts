/**
 * Shared pieces for the overlay family (dialog, alert-dialog, sheet, drawer,
 * popover, hover-card, tooltip) and for what builds on it (menus, select,
 * combobox, command, date picker). Private: import it from a component, not
 * from a demo.
 *
 * What it gives, and what the Radix original does that the kit does not:
 *
 * 1. `openState`: Radix's controllable open state over a kit overlay.
 *    Kit overlays are controlled (`open` prop plus `RequestedOpen` /
 *    `RequestedClose` events). `openState({ name, kit, props })` wraps one in
 *    a headless component that takes `open` / `defaultOpen` and emits
 *    `OpenChanged`, exactly like `useControllableState` + `onOpenChange`.
 *    The wrapper's parts are the kit's parts, unchanged.
 *
 * 2. `dataState`: Radix writes `data-state="open|closed"` on the overlay,
 *    content and trigger, and the shadcn classes animate with
 *    `data-[state=open]:animate-in data-[state=closed]:animate-out`. The kit
 *    keeps the popup shown while its own CSS animation runs after close
 *    (`data-ending-style`). Pass the kit's `open` (false from the moment the
 *    close starts, and during the ending phase) to `dataState`, and the exit
 *    animation plays like Radix's `Presence`. `stateAttrs` does the same for
 *    a builder, with the `data-state` and `data-disabled` Radix writes.
 *
 * 3. Floating positioning with Radix's names. Radix sets, on the popper
 *    content, `--radix-<name>-content-transform-origin`,
 *    `--radix-<name>-content-available-width|height` and
 *    `--radix-<name>-trigger-width|height` (name: `popover`, `tooltip`,
 *    `hover-card`, `dropdown-menu`, `select`, ...). `radixVars(name, side,
 *    align)` returns that inline style, from the kit's `--available-*` and
 *    `--anchor-*` variables (set on the positioner, so the popup inherits
 *    them). `radixOrigin` is Radix's `transformOrigin` middleware without an
 *    arrow. `popperDefaults` holds what Radix's `Popper` does by default and
 *    the kit does not: `fixed` positioning, no collision padding, a 4px
 *    default `sideOffset` is the caller's. `positionerBox` is the style a
 *    positioner needs to size like Radix's wrapper (`min-width: max-content`).
 *
 *    A props field named `dismissible: false` (the drawer's) makes the
 *    wrapper refuse every `RequestedClose`, as vaul's `onOpenChange` does; it
 *    is not passed on to the kit.
 *
 * Usage, from a component file:
 *
 * ```ts
 * import { Popover as KitPopover, PopoverProps } from "effect/ui/kit"
 * import { Popper, openState, stateAttrs, radixVars, popperDefaults } from "./_overlay"
 *
 * export const PopoverState = openState({
 *   name: "Popover",
 *   kit: KitPopover,
 *   props: { modal: Schema.optional(PopoverModal), ...Positioning.PositionerFields }
 * })
 *
 * // in the styled function: PopoverState(h, { key, props: { ...popperDefaults, sideOffset: 4 },
 * //   onEmit: { OpenChanged: ({ open }) => options.onOpenChange?.(open) }, view })
 * // content: stateAttrs(parts.popup(h.div), parts.open).attr("style", radixVars("popover", parts.side, parts.align))
 * ```
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import type { Positioning } from "effect/ui/kit"

// -----------------------------------------------------------------------------
// Open state
// -----------------------------------------------------------------------------

const OpenMessage = UiSchema.TaggedEnum({
  RequestedOpen: { triggerId: Schema.NullOr(Schema.String), reason: Schema.String },
  RequestedClose: { reason: Schema.String },
  // `focusOpenDelay` (the hover card's): Radix opens on any focus of the trigger, a mouse
  // click included, and closes on blur. The kit opens only for focus that shows a ring.
  FocusedTrigger: { visible: Schema.Boolean },
  BlurredTrigger: {},
  WaitedFocusOpen: { generation: Schema.Number },
  WaitedFocusClose: { generation: Schema.Number },
  // `exitTracker` (the tooltip's): the exit animation runs, ended, and how long it lasts.
  ExitStarted: {},
  ExitEnded: {},
  MeasuredExit: { ms: Schema.Number },
  // `host` (the drawer's): a mount attached through `parts.host` talks to the wrapper. `HostClose`
  // closes whatever `dismissible` says (vaul's `closeDrawer` is not a Radix `onOpenChange`);
  // `HostNotified` goes out as the `HostEmitted` event.
  HostClose: { reason: Schema.String },
  HostNotified: { name: Schema.String, value: Schema.Unknown }
})

/** The wrapper's message type, for a Mount attached with `parts.host`. */
export const OverlayMessage = OpenMessage
export type OverlayMessage = typeof OpenMessage.Type

/** The timer behind Radix's `openTimerRef` / `closeTimerRef`: reports back with the focus generation it was started for. */
const WaitForFocus = Command.make(
  "OverlayWaitForFocus",
  { args: { ms: Schema.Number, generation: Schema.Number, closing: Schema.Boolean } },
  ({ closing, generation, ms }) =>
    Effect.sleep(ms).pipe(
      Effect.as(closing ? OpenMessage.WaitedFocusClose({ generation }) : OpenMessage.WaitedFocusOpen({ generation }))
    )
)

/**
 * What the wrapper emits: every time the kit asks to open or close, whether
 * the state is controlled or not, as Radix calls `onOpenChange`. `reason` is
 * the kit's reason (`"trigger-press"`, `"escape-key"`, `"outside-press"`,
 * `"close-press"`, `"focus-out"`, `"trigger-hover"`, ...).
 */
export const OpenEvents = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean, reason: Schema.String },
  /** What a mount attached with `parts.host` reported (`HostNotified`). */
  HostEmitted: { name: Schema.String, value: Schema.Unknown }
})
export type OpenEvents = typeof OpenEvents.Type

/** The props every `openState` component has, beside the kit's own. */
export interface OpenProps {
  /** Controlled open state. With it, the wrapper keeps none of its own. */
  readonly open?: boolean | undefined
  /** The initial state when uncontrolled. */
  readonly defaultOpen?: boolean | undefined
  /** Open this many ms after any focus of the trigger, a mouse click included (Radix's hover card). */
  readonly focusOpenDelay?: number | undefined
  /** Close this many ms after the trigger loses the focus that opened it. */
  readonly focusCloseDelay?: number | undefined
  /** Refuse a request to open while the exit animation runs, as Radix's tooltip does. */
  readonly refuseOpenWhileExiting?: boolean | undefined
}

type KitProps<K> = K extends Component.Headless<infer P, any, any, any, any, any, any, any, any, any, any, any> ? P : never
type KitParts<K> = Component.Headless.Parts<K>

/**
 * What a Radix tooltip's content does around its exit (`Presence`), for the popup:
 *
 * - The exit animation's length comes from the animation, not a fixed 150 ms: a clone
 *   of the popup with `data-state="closed"` shows the `animation-duration` and delay its
 *   classes give (`data-[state=closed]:animate-out duration-300` ...). The wrapper keeps
 *   the number (`exitMs`) for the positioner's `display` hold.
 * - `ExitStarted` as the popup closes and `ExitEnded` when its animations finish, so a
 *   request to open in between can be refused.
 * - `snap`: Radix rounds the popper's position to a device pixel; round the positioner's
 *   `left` and `top` after every write (as `RadixFocus` does).
 */
const ExitTracker = Mount.makeStream(
  "OverlayExitTracker",
  { args: { open: Schema.Boolean, snap: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof OpenMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const popup: HTMLElement = node
        const send = (message: typeof OpenMessage.Type) => Queue.offerUnsafe(queue, message)
        let open = first.open
        let run = 0
        let measured = -1
        const seconds = (value: string) =>
          value.split(",").map((part) => {
            const text = part.trim()
            return text.endsWith("ms") ? Number.parseFloat(text) : Number.parseFloat(text) * 1000
          })
        const measure = () => {
          const parent = popup.parentElement
          if (parent === null) return
          const clone = popup.cloneNode(false) as HTMLElement
          clone.removeAttribute("id")
          clone.setAttribute("data-state", "closed")
          clone.setAttribute("aria-hidden", "true")
          parent.appendChild(clone)
          const style = getComputedStyle(clone)
          const durations = seconds(style.animationDuration)
          const delays = seconds(style.animationDelay)
          clone.remove()
          const total = Math.max(0, ...durations.map((duration, index) => duration + (delays[index % delays.length] ?? 0)))
          const ms = Math.round(total)
          if (ms !== measured && Number.isFinite(ms)) {
            measured = ms
            send(OpenMessage.MeasuredExit({ ms }))
          }
        }
        measure()
        const positioner = popup.parentElement
        let observer: MutationObserver | null = null
        if (first.snap && positioner !== null) {
          const round = () => {
            const ratio = window.devicePixelRatio || 1
            for (const side of ["left", "top"] as const) {
              const value = Number.parseFloat(positioner.style[side])
              if (Number.isNaN(value)) continue
              const snapped = Math.round(value * ratio) / ratio
              if (snapped !== value) positioner.style[side] = `${snapped}px`
            }
          }
          observer = new MutationObserver(round)
          observer.observe(positioner, { attributes: true, attributeFilter: ["style"] })
          round()
        }
        yield* Effect.acquireRelease(Effect.void, () =>
          Effect.sync(() => {
            run++
            observer?.disconnect()
          }))
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (now) =>
            Effect.sync(() => {
              if (now.open === open) return
              open = now.open
              const id = ++run
              if (open) {
                send(OpenMessage.ExitEnded())
                return
              }
              measure()
              send(OpenMessage.ExitStarted())
              const animations = popup.getAnimations()
              if (animations.length === 0) {
                send(OpenMessage.ExitEnded())
                return
              }
              Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).then(() => {
                if (id === run) send(OpenMessage.ExitEnded())
              })
            })
          )
        )
      })
    )
)

/**
 * Radix's controllable open state over a kit overlay.
 *
 * `props` are the kit's own props beside `open` (`modal`, `sideOffset`, ...),
 * as a Schema field record. The result is a headless component: call it with
 * `(h, { key, props: { open?, defaultOpen?, ...kitProps }, onEmit: { OpenChanged }, view })`.
 * `view` gets the kit's parts, plus `reason`: why the state last changed
 * (the kit's reason, `null` before any). `props` may be the kit's own props
 * fields (`DialogProps.fields`): its `open` is replaced by an optional one.
 */
export const openState = <K extends Component.Headless.Any, F extends Record<string, Schema.Top>>(config: {
  readonly name: string
  readonly kit: K
  readonly props: F
}): Component.Headless<
  OpenProps & Omit<KitProps<K>, "open">,
  OpenEvents,
  KitParts<K> & {
    readonly reason: string | null
    /** Apply to the kit trigger's builder when `focusOpenDelay` is set. */
    readonly focusOpen: (builder: any) => any
    /** The exit animation's length in ms, as `exitTracker` measured it (150 before). */
    readonly exitMs: number
    /** Apply to the popup's builder with `{ open, snap }`. */
    readonly exitTracker: (builder: any, config: { readonly open: boolean; readonly snap: boolean }) => any
    /**
     * Attach a Mount whose messages are the wrapper's own (`OverlayMessage`): `parts.host(builder, mount)`.
     * It can send `HostClose` and `HostNotified`.
     */
    readonly host: (builder: any, mount: any) => any
  }
> => {
  // The kit's own `open` is replaced by an optional one.
  const { open: _open, ...fields } = config.props as Record<string, Schema.Top>
  const Props = Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    /** Open this many ms after any focus of the trigger (Radix's hover card). Not given to the kit. */
    focusOpenDelay: Schema.optional(Schema.Number),
    /** Close this many ms after the trigger loses the focus that opened it. */
    focusCloseDelay: Schema.optional(Schema.Number),
    /** Refuse a request to open while the exit animation runs, as Radix's tooltip does. Not given to the kit. */
    refuseOpenWhileExiting: Schema.optional(Schema.Boolean),
    ...fields
  })
  const component = (Html.component as any)({
    name: config.name,
    props: Props,
    model: Schema.Struct({
      open: Schema.Boolean,
      reason: Schema.NullOr(Schema.String),
      /** Counts focus and blur of the trigger, so a stale timer is ignored. */
      generation: Schema.Number,
      /** The card was opened by a focus the kit ignores, so blur closes it. */
      focusOpened: Schema.Boolean,
      /** The exit animation is running (see `refuseOpenWhileExiting`). */
      exiting: Schema.Boolean,
      /** The exit animation's length in ms, measured by `exitTracker`. */
      exitMs: Schema.Number
    }),
    message: OpenMessage,
    events: OpenEvents
  }).make({
    init: ($: any) => ({
      open: $.props.defaultOpen ?? false,
      reason: null,
      generation: 0,
      focusOpened: false,
      exiting: false,
      exitMs: 150
    }),
    update: {
      ExitStarted: ($: any) => ($.model.exiting ? $.model : $.evolve({ exiting: true })),
      ExitEnded: ($: any) => ($.model.exiting ? $.evolve({ exiting: false }) : $.model),
      MeasuredExit: ($: any, { ms }: { ms: number }) => ($.model.exitMs === ms ? $.model : $.evolve({ exitMs: ms })),
      // Radix's tooltip closes itself when it opens while its content is still mounted for the
      // exit: opening fires `tooltip.open` and the exiting content's own listener closes it.
      RequestedOpen: ($: any, { reason }: { reason: string }) =>
        $.props.refuseOpenWhileExiting === true && $.model.exiting
          ? $.model
          : $.props.open === undefined
          ? $.evolve({ open: true, reason }).emit(OpenEvents.OpenChanged({ open: true, reason }))
          : $.evolve({ reason }).emit(OpenEvents.OpenChanged({ open: true, reason })),
      FocusedTrigger: ($: any, { visible }: { visible: boolean }) => {
        if (visible || $.props.focusOpenDelay === undefined) return $.model
        const generation = $.model.generation + 1
        return $.evolve({ generation }).run(
          WaitForFocus.make({ ms: $.props.focusOpenDelay, generation, closing: false })
        )
      },
      BlurredTrigger: ($: any) => {
        if ($.props.focusOpenDelay === undefined) return $.model
        const generation = $.model.generation + 1
        const open = $.props.open ?? $.model.open
        return open && $.model.focusOpened
          ? $.evolve({ generation }).run(
            WaitForFocus.make({ ms: $.props.focusCloseDelay ?? 0, generation, closing: true })
          )
          : $.evolve({ generation })
      },
      WaitedFocusOpen: ($: any, { generation }: { generation: number }) => {
        if (generation !== $.model.generation || ($.props.open ?? $.model.open)) return $.model
        const reason = "trigger-focus"
        return $.props.open === undefined
          ? $.evolve({ open: true, reason, focusOpened: true }).emit(OpenEvents.OpenChanged({ open: true, reason }))
          : $.evolve({ reason, focusOpened: true }).emit(OpenEvents.OpenChanged({ open: true, reason }))
      },
      WaitedFocusClose: ($: any, { generation }: { generation: number }) => {
        if (generation !== $.model.generation || !($.props.open ?? $.model.open)) return $.model
        const reason = "trigger-focus"
        return $.props.open === undefined
          ? $.evolve({ open: false, reason, focusOpened: false }).emit(OpenEvents.OpenChanged({ open: false, reason }))
          : $.evolve({ reason, focusOpened: false }).emit(OpenEvents.OpenChanged({ open: false, reason }))
      },
      HostNotified: ($: any, { name, value }: { name: string; value: unknown }) =>
        $.emit(OpenEvents.HostEmitted({ name, value })),
      HostClose: ($: any, { reason }: { reason: string }) =>
        $.props.open === undefined
          ? $.evolve({ open: false, reason, focusOpened: false }).emit(OpenEvents.OpenChanged({ open: false, reason }))
          : $.evolve({ reason, focusOpened: false }).emit(OpenEvents.OpenChanged({ open: false, reason })),
      // `dismissible: false` (the drawer's): every request to close is
      // refused, as vaul's `onOpenChange` does.
      RequestedClose: ($: any, { reason }: { reason: string }) =>
        $.props.dismissible === false
          ? $.evolve({})
          : $.props.open === undefined
          ? $.evolve({ open: false, reason, focusOpened: false }).emit(OpenEvents.OpenChanged({ open: false, reason }))
          : $.evolve({ reason, focusOpened: false }).emit(OpenEvents.OpenChanged({ open: false, reason }))
    },
    parts: (p: any, model: { open: boolean; reason: string | null; exitMs: number }) => {
      const {
        defaultOpen: _defaultOpen,
        open: controlled,
        dismissible: _dismissible,
        focusOpenDelay: _focusOpenDelay,
        focusCloseDelay: _focusCloseDelay,
        refuseOpenWhileExiting: _refuseOpenWhileExiting,
        ...rest
      } = p.props
      return p.child(config.kit, {
        props: { ...rest, open: controlled ?? model.open },
        onEmit: (event: any) =>
          event._tag === "RequestedOpen"
            ? OpenMessage.RequestedOpen({ triggerId: event.triggerId ?? null, reason: event.reason ?? "trigger-press" })
            : event._tag === "RequestedClose"
            ? OpenMessage.RequestedClose({ reason: event.reason ?? "close" })
            // The collapsible's own event: `Toggled { open, reason }`.
            : event._tag === "Toggled"
            ? event.open
              ? OpenMessage.RequestedOpen({ triggerId: null, reason: event.reason ?? "trigger-press" })
              : OpenMessage.RequestedClose({ reason: event.reason ?? "trigger-press" })
            : undefined,
        parts: (parts: object) => ({
          ...parts,
          reason: model.reason,
          /** The exit animation's length in ms, from the content's own animation. */
          exitMs: model.exitMs,
          /** Mount on the popup: reports the exit animation (see `refuseOpenWhileExiting`) and its length. */
          exitTracker: p.part((b: any, config: { readonly open: boolean; readonly snap: boolean }) =>
            b.onMount(ExitTracker(config))),
          host: p.part((b: any, mount: any) => b.onMount(mount)),
          /** The trigger's `focus` and `blur` for `focusOpenDelay`: apply it to the kit trigger's builder. */
          focusOpen: p.part("a", (b: any) =>
            b
              .on("focus", ({ focusVisible }: { focusVisible: boolean }) =>
                OpenMessage.FocusedTrigger({ visible: focusVisible }))
              .on("blur", OpenMessage.BlurredTrigger()))
        })
      })
    }
  })
  return component as any
}

// -----------------------------------------------------------------------------
// Focus
// -----------------------------------------------------------------------------

const tabbableSelector =
  'a[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex],[contenteditable=""],[contenteditable="true"]'

const tabbablesIn = (root: HTMLElement): ReadonlyArray<HTMLElement> =>
  [...root.querySelectorAll<HTMLElement>(tabbableSelector)].filter((element) => {
    if (element.tabIndex < 0 || (element as HTMLButtonElement).disabled || element.hidden) return false
    if (element.closest("[inert]") !== null) return false
    const style = getComputedStyle(element)
    return style.visibility !== "hidden" && style.display !== "none"
  })

/**
 * Radix's `FocusScope`, what the kit does differently:
 *
 * - Radix focuses the first tabbable element of the content as it mounts
 *   (an element marked `data-radix-autofocus` first, else the content itself) with a plain
 *   `focus()` and selects an input's text (`focusFirst(..., { select: true })`).
 *   A plain script `focus()` keeps Chrome's `:focus-visible` heuristic (the
 *   new element shows a ring when the one it took focus from did), where the
 *   kit's own initial focus decides by how the overlay was opened. This mount
 *   does Radix's, in the 12 frames after mount. Give the kit `initialFocus: false`, so it only focuses the
 *   popup of a modal and this moves focus on from there (a script `focus()`
 *   from the popup inherits the ring the trigger had, as Radix's does).
 *   `select` turns the text selection on.
 * - On unmount, which is after the exit animation (Radix's `Presence` keeps
 *   the content mounted until it ends), it gives focus back to the trigger
 *   (`onCloseAutoFocus`). The kit moves focus as the close starts. Give the
 *   kit `finalFocus: false` and `returnTo`, the trigger's id
 *   (`parts.triggerId`), and focus goes to the trigger after the exit, in a
 *   `setTimeout(0)` like Radix's. Leave `returnTo` `null` to leave focus alone.
 *
 * Mount it on the popup. Also remove the popup's `inert` (the kit sets it
 * while closing, Radix does not): `.attr("inert", undefined)`.
 */
export const RadixFocus = Mount.make(
  "OverlayRadixFocus",
  { args: { select: Schema.Boolean, returnTo: Schema.NullOr(Schema.String), focusIn: Schema.optional(Schema.Boolean), snap: Schema.optional(Schema.Boolean), keepFocus: Schema.optional(Schema.Boolean) } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let current = args
      let frame = 0
      let frames = 0
      const document = node.ownerDocument
      const inside = () => {
        const active = document.activeElement
        return active !== null && node.contains(active)
      }
      const focusIn = () => {
        if (current.focusIn === false) return true
        // Focus on the popup itself is the kit's own (it focuses the popup of
        // a modal when `initialFocus` is false): Radix's goes further in.
        if (inside() && document.activeElement !== node) return true
        const marked = node.querySelector<HTMLElement>("[data-radix-autofocus]")
        const target = marked ?? tabbablesIn(node)[0] ?? node
        target.focus({ preventScroll: true })
        if (!inside()) return false
        if (current.select && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
          target.select()
        }
        return true
      }
      // The kit focuses the popup of a modal a frame or two after mount, so
      // keep watching for 12 frames and move focus on whenever it is there.
      const attempt = () => {
        focusIn()
        if (frames++ < 12) frame = requestAnimationFrame(attempt)
      }
      // Radix rounds the popper's position to a device pixel (floating-ui's
      // `roundByDPR`); the kit writes fractions, which blurs text by half a
      // pixel. Round the positioner's `left` and `top` after every write.
      const positioner = node.parentElement
      let observer: MutationObserver | null = null
      if (current.snap === true && positioner !== null) {
        const round = () => {
          const ratio = window.devicePixelRatio || 1
          for (const side of ["left", "top"] as const) {
            const value = Number.parseFloat(positioner.style[side])
            if (Number.isNaN(value)) continue
            const snapped = Math.round(value * ratio) / ratio
            if (snapped !== value) positioner.style[side] = `${snapped}px`
          }
        }
        observer = new MutationObserver(round)
        observer.observe(positioner, { attributes: true, attributeFilter: ["style"] })
        round()
      }
      // `keepFocus`: Radix keeps focus on the element inside the content for the whole
      // exit animation (its FocusScope returns it to the trigger only on unmount); the kit
      // blurs it a frame after the close starts. Put it back, with the ring it had, unless
      // a press outside took it away.
      let stopKeepFocus: (() => void) | undefined
      if (args.keepFocus === true) {
        // Chrome's `:focus-visible` follows the last input: a key shows the ring, a press hides it.
        let keyboard = false
        let pressing = false
        const onKey = () => void (keyboard = true)
        const onFocusOut = (event: FocusEvent) => {
          const target = event.target
          if (current.keepFocus !== true || pressing || event.relatedTarget !== null) return
          if (node.getAttribute("data-state") !== "closed" || !(target instanceof HTMLElement)) return
          queueMicrotask(() => {
            if (!target.isConnected || !node.contains(target) || document.activeElement !== document.body) return
            target.focus({ preventScroll: true, focusVisible: keyboard } as FocusOptions)
          })
        }
        const onDown = () => {
          pressing = true
          keyboard = false
        }
        const onUp = () => void (pressing = false)
        node.addEventListener("focusout", onFocusOut)
        document.addEventListener("keydown", onKey, true)
        document.addEventListener("pointerdown", onDown, true)
        document.addEventListener("pointerup", onUp, true)
        stopKeepFocus = () => {
          node.removeEventListener("focusout", onFocusOut)
          document.removeEventListener("keydown", onKey, true)
          document.removeEventListener("pointerdown", onDown, true)
          document.removeEventListener("pointerup", onUp, true)
        }
      }
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          observer?.disconnect()
          stopKeepFocus?.()
          cancelAnimationFrame(frame)
          const target = current.returnTo
          if (target === null) return
          setTimeout(() => {
            const trigger = document.getElementById(target)
            if (trigger !== null) trigger.focus()
          }, 0)
        })
      )
      attempt()
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => void (current = next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// data-state
// -----------------------------------------------------------------------------

/** Radix's `data-state` for an overlay: `"open"` or `"closed"`. */
export const dataState = (open: boolean): "open" | "closed" => (open ? "open" : "closed")

type Attributed = { readonly attr: (name: string, value: string | undefined) => any }

/**
 * Writes Radix's `data-state` on a part builder. Pass the kit's `open`: it is
 * false as soon as the close starts, and stays false while the kit keeps the
 * popup shown for its exit animation.
 */
export const stateAttrs = <B extends Attributed>(builder: B, open: boolean): ReturnType<B["attr"]> =>
  builder.attr("data-state", dataState(open))

// -----------------------------------------------------------------------------
// Modal content (dialog, alert dialog, sheet)
// -----------------------------------------------------------------------------

/**
 * The portal, overlay and popup of a Radix modal `Content`, from the kit
 * `Dialog`'s parts: what `<DialogContent>`, `<SheetContent>` and
 * `<AlertDialogContent>` render. Returns the popup builder: the caller chains
 * its children (and classes and attributes) on it, and the portal and overlay
 * are drawn around it when it is built. `undefined` while the dialog is
 * closed and its exit animation is over.
 *
 * It sets Radix's `data-state` on the overlay and the popup, removes the
 * kit's `inert` while closing, and mounts `RadixFocus`, so the exit animation
 * plays with focus still inside and the trigger takes focus after it, as in
 * Radix. `close` adds the close button after the caller's children. `role`
 * replaces the popup's `dialog` role (`"alertdialog"`).
 */
export const modalContent = <M>(
  h: Html.H<M>,
  parts: any,
  options: {
    readonly overlayClass: string
    readonly popupClass: string
    readonly close?: (() => unknown) | undefined
    readonly role?: string | undefined
  }
): any => {
  if (!parts.mounted) return undefined
  const open: boolean = parts.open
  let popup = stateAttrs(parts.popup(h.div.attr("class", options.popupClass)), open)
    .attr("inert", undefined)
    .onMount(RadixFocus({ select: true, returnTo: parts.triggerId, keepFocus: true }))
  if (options.role !== undefined) popup = popup.attr("role", options.role)
  return popup.forward((node: any) =>
    parts.portal(h.div).children(
      stateAttrs(parts.backdrop(h.div.attr("class", options.overlayClass)), open),
      options.close === undefined ? node : node.children(options.close())
    )
  )
}

// -----------------------------------------------------------------------------
// Floating positioning, Radix style
// -----------------------------------------------------------------------------

/**
 * What Radix's `Popper` does without being asked, as kit positioning props:
 * fixed positioning (the wrapper is `position: fixed`), no collision padding
 * (Radix's default is 0, the kit's 5), and Radix's `avoidCollisions`
 * (flip, then shift) with its `sticky: "partial"` default.
 */
export const popperDefaults = {
  positionMethod: "fixed",
  collisionPadding: 0
} as const satisfies Positioning.PositionerOptions

/**
 * Radix's `transformOrigin` without an arrow: the popup edge facing the
 * anchor, centred, or at the start or end for `align`. A percentage, so it
 * resolves against whichever element uses it (Radix gives pixels for the
 * wrapper's size, the same box).
 */
export const radixOrigin = (side: string, align: string): string => {
  const cross = align === "start" ? "0%" : align === "end" ? "100%" : "50%"
  switch (side) {
    case "top":
      return `${cross} 100%`
    case "left":
    case "inline-start":
      return `100% ${cross}`
    case "right":
    case "inline-end":
      return `0% ${cross}`
    default:
      return `${cross} 0%`
  }
}

/**
 * The inline style Radix gives a popper content, with the names the shadcn
 * classes use. `name` is the Radix package name, such as `"popover"`,
 * `"tooltip"`, `"hover-card"`, `"dropdown-menu"`, `"select"`. Set it on the
 * popup (the kit's `--available-*` and `--anchor-*` come from the positioner
 * above it).
 */
export const radixVars = (name: string, side: string, align: string): string =>
  [
    `--radix-${name}-content-transform-origin:${radixOrigin(side, align)}`,
    `--radix-${name}-content-available-width:var(--available-width)`,
    `--radix-${name}-content-available-height:var(--available-height)`,
    `--radix-${name}-trigger-width:var(--anchor-width)`,
    `--radix-${name}-trigger-height:var(--anchor-height)`
  ].join(";")

/**
 * The style that makes a kit positioner size like Radix's popper wrapper:
 * `min-width: max-content`, so a popup near the viewport's edge keeps its
 * natural width instead of wrapping.
 */
export const positionerBox = "min-width:max-content"

/**
 * The positioning props every popper takes, as Radix's `Content` does:
 * `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding`, ... The
 * kit places a popup from its component's props, so the styled component
 * takes them where `Popover` etc. are called.
 */
export type PopperOptions = Positioning.PositionerOptions

/**
 * The portal, positioner and popup of a Radix popper `Content` (popover,
 * hover card) from the kit's parts. Returns the popup builder: the caller
 * chains its children, and the portal and the positioner (Radix's
 * `data-radix-popper-content-wrapper`) are drawn around it when it is built.
 * `undefined` once the popup is gone after its exit animation.
 *
 * - `name`: the Radix package name for the CSS variables (`"popover"`).
 * - `focusIn`: Radix focuses into the content as it mounts (`RadixFocus`).
 * - `returnFocus`: give focus back to the trigger after the exit.
 * - `noTabindex`: remove the kit's `tabindex="-1"` on the popup.
 */
export const popperContent = <M>(
  h: Html.H<M>,
  parts: any,
  options: {
    readonly name: string
    readonly popupClass: string
    readonly focusIn?: boolean | undefined
    readonly returnFocus?: boolean | undefined
    /** Drop the `tabindex="-1"` the kit gives a hover card's popup: Radix's has none. */
    readonly noTabindex?: boolean | undefined
  }
): any => {
  if (!parts.mounted) return undefined
  const open: boolean = parts.open
  let popup = stateAttrs(parts.popup(h.div.attr("class", options.popupClass)), open)
    .attr("style", radixVars(options.name, parts.side, parts.align))
    .attr("inert", undefined)
  if (options.noTabindex === true) popup = popup.attr("tabindex", undefined)
  popup = popup.onMount(
    RadixFocus({
      focusIn: options.focusIn === true,
      select: true,
      snap: true,
      returnTo: options.returnFocus === true ? parts.triggerId ?? null : null
    })
  )
  return popup.forward((node: any) =>
    parts.portal(h.div).children(parts.positioner(h.div.attr("style", positionerBox)).children(node))
  )
}
