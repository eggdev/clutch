/**
 * Radix's `RovingFocusGroup`, as a mount on the group's root: the root is a
 * tab stop (`tabindex="0"`) that hands keyboard focus to the active item,
 * the last focused item holds the one item tab stop, arrow keys, Home and End
 * move focus (from a `setTimeout`, as Radix does), and Shift+Tab steps the
 * root out of the way so focus can leave backwards.
 *
 * Items are the elements with `data-radix-collection-item` inside the root.
 * An item is focusable unless it is disabled, and active when its
 * `data-state` is `checked` or `on`.
 *
 * `selectOnArrow` is the radio group's behavior: an item focused while an
 * arrow key is down is clicked, so arrows pick as they move.
 */
import { Effect, Schema } from "effect"
import { Component, Mount } from "effect/ui"

const ITEM = "[data-radix-collection-item]"

const intents: Record<string, "first" | "last" | "prev" | "next"> = {
  ArrowLeft: "prev",
  ArrowUp: "prev",
  ArrowRight: "next",
  ArrowDown: "next",
  PageUp: "first",
  Home: "first",
  PageDown: "last",
  End: "last"
}

const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]

const focusFirst = (candidates: ReadonlyArray<HTMLElement>) => {
  const previous = document.activeElement
  for (const candidate of candidates) {
    if (candidate === previous) return
    candidate.focus()
    if (document.activeElement !== previous) return
  }
}

const wrapArray = <T>(array: ReadonlyArray<T>, startIndex: number): Array<T> =>
  array.map((_, index) => array[(startIndex + index) % array.length]!)

export const RovingFocus = Mount.make(
  "RovingFocus",
  {
    args: {
      selectOnArrow: Schema.Boolean,
      loop: Schema.Boolean,
      orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"]))
    }
  },
  (node: unknown, args) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const root: HTMLElement = node
      let clickFocus = false
      let backOut = false
      let arrowPressed = false
      let current: HTMLElement | null = null

      const items = () => [...root.querySelectorAll<HTMLElement>(ITEM)]
      const focusable = () => items().filter((item) => !(item as HTMLButtonElement).disabled)
      const syncRoot = () => {
        root.tabIndex = backOut || focusable().length === 0 ? -1 : 0
      }
      const setCurrent = (item: HTMLElement) => {
        current = item
        for (const other of items()) other.tabIndex = other === item ? 0 : -1
      }
      const itemOf = (target: EventTarget | null) =>
        target instanceof Element ? target.closest<HTMLElement>(ITEM) : null

      const onMouseDown = (event: MouseEvent) => {
        clickFocus = true
        const item = itemOf(event.target)
        if (item === null) return
        if ((item as HTMLButtonElement).disabled) event.preventDefault()
        else setCurrent(item)
      }
      const onFocusIn = (event: FocusEvent) => {
        const item = itemOf(event.target)
        if (item !== null && event.target === item) {
          setCurrent(item)
          if (args.selectOnArrow && arrowPressed) item.click()
        }
        const keyboard = !clickFocus
        if (event.target === root && keyboard && !backOut) {
          const available = focusable()
          const active = available.find((candidate) => {
            const state = candidate.getAttribute("data-state")
            return state === "checked" || state === "on"
          })
          const candidates = [active, current ?? undefined, ...available].filter(
            (candidate): candidate is HTMLElement => candidate !== undefined
          )
          focusFirst(candidates)
        }
        clickFocus = false
      }
      const onFocusOut = () => {
        backOut = false
        syncRoot()
      }
      const onKeyDown = (event: KeyboardEvent) => {
        const item = itemOf(event.target)
        if (item === null) return
        if (event.key === "Tab" && event.shiftKey) {
          backOut = true
          syncRoot()
          return
        }
        if (args.selectOnArrow && event.key === "Enter") event.preventDefault()
        if (event.target !== item) return
        const key = event.key
        if (args.orientation === "vertical" && (key === "ArrowLeft" || key === "ArrowRight")) return
        if (args.orientation === "horizontal" && (key === "ArrowUp" || key === "ArrowDown")) return
        const intent = intents[key]
        if (intent === undefined) return
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        event.preventDefault()
        let candidates = focusable()
        if (intent === "last") candidates.reverse()
        else if (intent === "prev" || intent === "next") {
          if (intent === "prev") candidates.reverse()
          const index = candidates.indexOf(item)
          candidates = args.loop ? wrapArray(candidates, index + 1) : candidates.slice(index + 1)
        }
        setTimeout(() => focusFirst(candidates))
      }
      const onDocumentKeyDown = (event: KeyboardEvent) => {
        if (ARROWS.includes(event.key)) arrowPressed = true
      }
      const onDocumentKeyUp = () => {
        arrowPressed = false
      }

      const rootListeners: ReadonlyArray<readonly [string, EventListener]> = [
        ["mousedown", onMouseDown as EventListener],
        ["focusin", onFocusIn as EventListener],
        ["focusout", onFocusOut as EventListener],
        ["keydown", onKeyDown as EventListener]
      ]
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          syncRoot()
          for (const [name, listener] of rootListeners) root.addEventListener(name, listener)
          document.addEventListener("keydown", onDocumentKeyDown)
          document.addEventListener("keyup", onDocumentKeyUp)
        }),
        () =>
          Effect.sync(() => {
            for (const [name, listener] of rootListeners) root.removeEventListener(name, listener)
            document.removeEventListener("keydown", onDocumentKeyDown)
            document.removeEventListener("keyup", onDocumentKeyUp)
          })
      )
      return yield* Effect.never
    }).pipe(Effect.scoped)
)
