import { animate, type AnimationPlaybackControls, type DOMKeyframesDefinition } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, lagged, targetStyle } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { layoutMotion } from "./_motion-layout"

// CodeTabs: a tab bar with a sliding indicator over a code panel that slides
// and fades between tabs.
//
// The panel is `<AnimatePresence mode="popLayout" initial={false}>` around one
// `motion.div` keyed by the tab. A Mount owns that subtree, as the original's
// AnimatePresence does: it measures the leaving panel, pops it out of the flow
// (absolute, at its own size and place), slides and fades it out while the new
// panel slides and fades in, then removes it. The leaving panel keeps the `exit`
// prop it was last rendered with, as React's does: `-direction * 20` for the
// direction of the render that showed it, not of the render that removes it.

export interface CodeTab {
  readonly label: string
  readonly lang: string
  readonly code: string
}

const CodeTabsMessage = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number }
})

const PANEL_TRANSITION = { duration: 0.2, ease: "easeInOut" } as const
const PANEL_CLASS = "p-4 m-0 bg-transparent text-xs leading-relaxed overflow-x-auto text-foreground"

interface Panel {
  readonly element: HTMLElement
  readonly code: HTMLElement
  /** The `direction` of the last render, which the `exit` prop is made from. */
  direction: number
  exiting: boolean
  controls: AnimationPlaybackControls | undefined
}

const POP_PROPERTIES = ["position", "width", "height", "left", "top"] as const

const Panels = Mount.make(
  "CodeTabsPanels",
  { args: { index: Schema.Number, direction: Schema.Number, code: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const host: HTMLElement = node
      const panels = new Map<number, Panel>()
      let current = first.index

      const create = (index: number, direction: number, code: string, enter: boolean) => {
        const element = document.createElement("div")
        const pre = document.createElement("pre")
        pre.className = PANEL_CLASS
        const codeElement = document.createElement("code")
        codeElement.textContent = code
        pre.append(codeElement)
        element.append(pre)
        const initial = { opacity: 0, x: direction * 20 }
        const style = enter
          ? targetStyle(initial)
          : firstStyle({ initial: false, animate: { opacity: 1, x: 0 } })
        element.setAttribute("style", Object.entries(style).map(([name, value]) => `${name}:${value}`).join(";"))
        host.append(element)
        const panel: Panel = { element, code: codeElement, direction, exiting: false, controls: undefined }
        panels.set(index, panel)
        if (enter) {
          animate(element, initial as DOMKeyframesDefinition, { duration: 0 } as never)
          panel.controls = animate(element, { opacity: 1, x: 0 } as DOMKeyframesDefinition, lagged(PANEL_TRANSITION) as never)
        } else {
          animate(element, { opacity: 1, x: 0 } as DOMKeyframesDefinition, { duration: 0 } as never)
        }
        return panel
      }

      /** `PopChild`: measure the panel where it is, then take it out of the flow at that size and place. */
      const pop = (element: HTMLElement) => {
        const style = getComputedStyle(element)
        const width = parseFloat(style.width)
        const height = parseFloat(style.height)
        if (!width || !height) return
        const rtl = style.direction === "rtl"
        const parent = element.offsetParent
        const parentWidth = parent instanceof HTMLElement ? parent.offsetWidth || 0 : 0
        const left = element.offsetLeft
        const right = parentWidth - width - left
        element.style.setProperty("position", "absolute", "important")
        element.style.setProperty("width", `${width}px`, "important")
        element.style.setProperty("height", `${height}px`, "important")
        element.style.setProperty(rtl ? "right" : "left", `${rtl ? right : left}px`, "important")
        element.style.setProperty("top", `${element.offsetTop}px`, "important")
      }
      const unpop = (element: HTMLElement) => {
        for (const name of POP_PROPERTIES) element.style.removeProperty(name)
        element.style.removeProperty("right")
      }

      const leave = (index: number) => {
        const panel = panels.get(index)
        if (panel === undefined || panel.exiting) return
        panel.exiting = true
        pop(panel.element)
        panel.controls?.stop()
        const controls = animate(
          panel.element,
          { opacity: 0, x: panel.direction * -20 } as DOMKeyframesDefinition,
          lagged(PANEL_TRANSITION) as never
        )
        panel.controls = controls
        controls.finished.then(
          () => {
            if (panel.exiting && panels.get(index) === panel) {
              panel.element.remove()
              panels.delete(index)
            }
          },
          () => undefined
        )
      }

      create(first.index, first.direction, first.code, false)

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          for (const panel of panels.values()) panel.controls?.stop()
        })
      )

      yield* Stream.runForEach(changes, ({ index, direction, code }) =>
        Effect.sync(() => {
          if (index === current) {
            // The same tab rendered again: its `exit` is made from this render's direction.
            const panel = panels.get(index)
            if (panel !== undefined) {
              panel.direction = direction
              if (panel.code.textContent !== code) panel.code.textContent = code
            }
            return
          }
          leave(current)
          current = index
          const back = panels.get(index)
          if (back !== undefined && back.exiting) {
            // The tab returned while it was leaving: it comes back where it was.
            back.exiting = false
            back.direction = direction
            unpop(back.element)
            back.controls?.stop()
            back.controls = animate(back.element, { opacity: 1, x: 0 } as DOMKeyframesDefinition, lagged(PANEL_TRANSITION) as never)
            if (back.code.textContent !== code) back.code.textContent = code
          } else {
            create(index, direction, code, true)
          }
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const CodeTabsState = Html.component({
  name: "CodeTabs",
  props: Schema.Struct({
    tabs: Schema.Array(Schema.Struct({ label: Schema.String, lang: Schema.String, code: Schema.String })),
    defaultTab: Schema.Number,
    uid: Schema.String,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ activeIndex: Schema.Number, direction: Schema.Number }),
  message: CodeTabsMessage
}).make({
  init: ($) => ({ activeIndex: $.props.defaultTab, direction: 0 }),
  update: {
    // The direction follows the click, even on the active tab (where it reads as backwards).
    Selected: ($, { index }) => $.evolve({ direction: index > $.model.activeIndex ? 1 : -1, activeIndex: index })
  },
  view: (h, model) => {
    const { tabs, uid, className } = h.props
    const { activeIndex, direction } = model
    const active = tabs[activeIndex]
    const indicator = {
      layoutId: `code-tab-indicator-${uid}`,
      layoutTransition: { type: "spring" as const, stiffness: 500, damping: 35 }
    }
    return h.div
      .attr("class", cn("rounded-md border border-border bg-card shadow-sm overflow-hidden", className))
      .children(
        // Tab bar
        h.div.attr("class", "relative flex border-b border-border bg-card/60").children(
          tabs.map((tab, i) =>
            h.button
              .key(tab.label)
              .on("click", CodeTabsMessage.Selected({ index: i }))
              .attr(
                "class",
                cn(
                  "relative px-4 py-2.5 text-xs font-medium transition-colors",
                  i === activeIndex ? "text-foreground" : "text-muted-foreground hover:text-foreground/80"
                )
              )
              .children(
                i === activeIndex
                  ? h.div
                    .attr("class", "absolute bottom-0 left-0 right-0 h-[0.125rem] bg-primary")
                    .onMount(layoutMotion(indicator))
                  : null,
                tab.label
              )
          )
        ),
        // Code content
        h.div
          .attr("class", "relative overflow-hidden")
          .onMount(Panels({ index: activeIndex, direction, code: active?.code ?? "" }))
      )
  }
})

export interface CodeTabsOptions {
  /** Tells two sets of tabs in one view apart. */
  readonly key?: string | undefined
  readonly tabs: ReadonlyArray<CodeTab>
  readonly defaultTab?: number | undefined
  readonly className?: string | undefined
}

const CodeTabs = <M>(h: Html.H<M>, options: CodeTabsOptions) =>
  CodeTabsState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      tabs: options.tabs,
      defaultTab: options.defaultTab ?? 0,
      uid: h.id("code-tabs", options.key),
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

export { CodeTabs }
