import { Effect, Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, installCss, POP_IN, rawSvg, SHIMMER_TEXT, shape } from "./_ai-shared.ts"
import { TabsState } from "./tabs.ts"

// FineTuneCard: compact interactive inspector where the agent adjusts design
// properties. Number fields scrub: drag the label for an east-west adjust,
// use arrow keys (Shift for x10), or type directly.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/

installCss("bui-fine-tune-card-keyframes", `${SHIMMER_TEXT}\n${POP_IN}`)

type FieldName = "width" | "height" | "radius" | "opacity"
const Field = Schema.Literals(["width", "height", "radius", "opacity"])

const FIELDS: Record<FieldName, { readonly label: string; readonly min: number; readonly max: number; readonly start: number; readonly suffix: string }> = {
  width: { label: "W", min: 40, max: 999, start: 324, suffix: "" },
  height: { label: "H", min: 24, max: 999, start: 96, suffix: "" },
  radius: { label: "Radius", min: 0, max: 64, start: 28, suffix: "" },
  opacity: { label: "Opacity", min: 0, max: 100, start: 100, suffix: "%" }
}

const SEGMENTS = ["row", "col", "grid"] as const

const FineTuneMessage = UiSchema.TaggedEnum({
  SegChanged: { value: Schema.String },
  Scrubbed: { field: Field, value: Schema.Number },
  Nudged: { field: Field, delta: Schema.Number },
  Typed: { field: Field, raw: Schema.String },
  MenuToggled: {},
  TypePicked: { item: Schema.String }
})

const clampTo = (field: FieldName, v: number) => Math.min(FIELDS[field].max, Math.max(FIELDS[field].min, Math.round(v)))

/**
 * The label's drag and keys: a pointer press captures the pointer and every
 * move sets the value from the distance dragged (two pixels per step); the
 * arrow keys step by `step` (x10 with Shift).
 */
const Scrub = behavior(
  "FineTuneScrub",
  { field: Field, value: Schema.Number, step: Schema.Number },
  ({ node, args, send }) => {
    let current = args
    let drag: { x: number; v: number } | null = null
    const change = (v: number) =>
      send(FineTuneMessage.Scrubbed({ field: current.field, value: clampTo(current.field, v) }) as never)
    // A key steps the value the Model holds now, not the one this mount last
    // saw, so two keys pressed before a render both count.
    const nudge = (delta: number) => send(FineTuneMessage.Nudged({ field: current.field, delta }) as never)
    const onDown = (e: PointerEvent) => {
      ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
      drag = { x: e.clientX, v: current.value }
    }
    const onMove = (e: PointerEvent) => {
      if (!drag) return
      change(drag.v + ((e.clientX - drag.x) / 2) * current.step)
    }
    const onUp = () => {
      drag = null
    }
    const onKey = (e: KeyboardEvent) => {
      const mult = e.shiftKey ? 10 : 1
      if (e.key === "ArrowUp" || e.key === "ArrowRight") {
        e.preventDefault()
        nudge(current.step * mult)
      } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
        e.preventDefault()
        nudge(-current.step * mult)
      }
    }
    node.addEventListener("pointerdown", onDown)
    node.addEventListener("pointermove", onMove)
    node.addEventListener("pointerup", onUp)
    node.addEventListener("keydown", onKey)
    return Object.assign(
      () => {
        node.removeEventListener("pointerdown", onDown)
        node.removeEventListener("pointermove", onMove)
        node.removeEventListener("pointerup", onUp)
        node.removeEventListener("keydown", onKey)
      },
      { update: (next: typeof args) => (current = next) }
    )
  },
  { restart: "update" }
)

/**
 * What React does when a controlled input rejects or rewrites what was typed:
 * it sets `node.value` back, and the caret goes to the end. The host here puts
 * the selection of an earlier edit back instead (the whole text, after a
 * focus), so when the value the Model settled on is not what was typed, the
 * caret goes to the end once the render has landed. An edit the Model accepts
 * as typed keeps the caret where the browser put it, as in React.
 */
const CaretAtEnd = behavior(
  "FineTuneCaretAtEnd",
  { value: Schema.Number },
  ({ node, args }) => {
    const input = node as HTMLInputElement
    let current = args
    let frame = 0
    const onInput = () => {
      const typed = input.value
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (typed === String(current.value) || document.activeElement !== input) return
          const end = input.value.length
          input.setSelectionRange(end, end)
        })
      })
    }
    input.addEventListener("input", onInput)
    return Object.assign(
      () => {
        cancelAnimationFrame(frame)
        input.removeEventListener("input", onInput)
      },
      { update: (next: typeof args) => (current = next) }
    )
  },
  { restart: "update" }
)

const ScrubField = <M>(h: Html.H<M>, field: FieldName, value: number) => {
  const { label, min, max, suffix, start } = FIELDS[field]
  const active = value !== start
  return h.label
    .key(field)
    .attr(
      "class",
      cn(
        "flex h-[1.625rem] min-w-0 items-center gap-1 rounded-md py-1 pr-1 pl-0.5 transition-[background-color,box-shadow] duration-base",
        active ? "bg-primary/10 shadow-[0_0_0_0.0625rem_var(--primary)]" : "bg-muted"
      )
    )
    .children(
      h.span
        .attr("role", "slider")
        .attr("aria-label", label)
        .attr("aria-valuenow", String(value))
        .attr("aria-valuemin", String(min))
        .attr("aria-valuemax", String(max))
        .attr("tabindex", "0")
        .attr(
          "class",
          "flex h-full shrink-0 cursor-ew-resize touch-none items-center rounded-[0.25rem] px-0.5 text-[0.75rem] text-muted-foreground select-none hover:text-foreground focus-visible:text-primary focus-visible:outline-none"
        )
        .onMount(Scrub({ field, value, step: 1 }))
        .children(label),
      h.input
        .attr("inputmode", "numeric")
        .value(String(value))
        .on("input", ({ value: raw }: { readonly value: string }) => FineTuneMessage.Typed({ field, raw }) as any)
        .attr("aria-label", `${label} value`)
        .attr("class", "min-w-0 flex-1 bg-transparent text-[0.75rem] text-foreground tabular-nums outline-none")
        .onMount(CaretAtEnd({ value })),
      suffix === ""
        ? null
        : h.span.attr("class", "shrink-0 pr-0.5 text-[0.7188rem] text-muted-foreground").children(suffix)
    )
}

const SegmentIcon = <M>(h: Html.H<M>, kind: string) => {
  const dot = "size-1.5 rounded-[0.125rem] border-[0.075rem] border-current"
  if (kind === "row") {
    return h.span.attr("class", "flex gap-0.5").children([0, 1, 2].map((i) => h.span.key(String(i)).attr("class", dot)))
  }
  if (kind === "col") {
    return h.span.attr("class", "flex flex-col gap-0.5").children([0, 1].map((i) => h.span.key(String(i)).attr("class", dot)))
  }
  return h.span.attr("class", "grid grid-cols-2 gap-0.5").children([0, 1, 2, 3].map((i) => h.span.key(String(i)).attr("class", dot)))
}

// -----------------------------------------------------------------------------
// The layout tabs: `Tabs` / `TabsList` / `TabsTrigger` from `tabs.ts`, with the
// trigger's own `aria-label` (the shared `trigger` part passes only a class).
// -----------------------------------------------------------------------------

/**
 * Radix's `RovingFocusGroup` on the list: see `RovingGroup` in `tabs.ts`.
 */
const RovingGroup = Mount.make(
  "FineTuneRovingGroup",
  { args: {} },
  (node: unknown) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let clickFocus = false
      const tabs = () =>
        [...node.querySelectorAll<HTMLButtonElement>('[role="tab"]')].filter((tab) => !tab.disabled)
      const onMouseDown = () => {
        clickFocus = true
      }
      const onFocus = (event: FocusEvent) => {
        const fromClick = clickFocus
        clickFocus = false
        if (event.target !== node || fromClick) return
        const items = tabs()
        const target = items.find((tab) => tab.getAttribute("aria-selected") === "true") ?? items[0]
        target?.focus()
      }
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Tab" && event.shiftKey && event.target !== node) node.tabIndex = -1
      }
      const onFocusOut = (event: FocusEvent) => {
        if (!(event.relatedTarget instanceof Node && node.contains(event.relatedTarget))) node.tabIndex = 0
      }
      const listeners = [
        ["mousedown", onMouseDown],
        ["focus", onFocus],
        ["keydown", onKeyDown],
        ["focusout", onFocusOut]
      ] as const
      yield* Effect.acquireRelease(
        Effect.sync(() => listeners.forEach(([name, f]) => node.addEventListener(name, f as EventListener))),
        () => Effect.sync(() => listeners.forEach(([name, f]) => node.removeEventListener(name, f as EventListener)))
      )
      return yield* Effect.never
    }).pipe(Effect.scoped)
)

const layoutTabs = <M>(h: Html.H<M>, seg: string, uid: string) =>
  TabsState(h, {
    key: uid,
    props: { tabs: SEGMENTS.map((value) => ({ value })), value: seg },
    onEmit: { ValueChanged: ({ value }: { readonly value: string }) => FineTuneMessage.SegChanged({ value }) as any },
    view: (parts: any) => {
      const orientation = parts.orientation
      return parts.root(h.div.attr("dir", "ltr")).children(
        parts
          .list(
            h.div.attr(
              "class",
              cn(
                "inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground",
                "grid w-full grid-cols-3 items-stretch bg-secondary"
              )
            )
          )
          .attr("aria-orientation", orientation)
          .attr("tabindex", "0")
          .attr("data-activation-direction", undefined)
          .style({ outline: "none" })
          .onMount(RovingGroup({}))
          .attr("aria-label", "Layout")
          .children(
            SEGMENTS.map((value) => {
              const active = parts.value === value
              const indicator = { layoutId: `tabs-indicator-${uid}`, transition: springInteraction }
              return parts
                .tab({
                  element: h.button
                    .attr(
                      "class",
                      cn(
                        "relative inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-foreground",
                        "px-0"
                      )
                    )
                    .attr("data-state", active ? "active" : "inactive")
                    .attr("data-orientation", orientation)
                    .attr("aria-label", `${value} layout`),
                  value
                })
                .attr("key", undefined)
                .children(
                  active
                    ? h.div
                      .attr("class", "absolute inset-0 rounded-sm bg-background shadow-sm")
                      .style(firstStyle(indicator))
                      .onMount(motion(indicator))
                    : null,
                  h.span.attr("class", "relative z-10").children(SegmentIcon(h, value))
                )
            })
          )
      )
    }
  } as any)

// -----------------------------------------------------------------------------
// The card
// -----------------------------------------------------------------------------

export const FineTuneCardComponent = Html.component({
  name: "FineTuneCard",
  props: Schema.Struct({
    target: Schema.String,
    typeOptions: Schema.Array(Schema.String),
    tabsKey: Schema.String,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    seg: Schema.String,
    width: Schema.Number,
    height: Schema.Number,
    radius: Schema.Number,
    opacity: Schema.Number,
    menuOpen: Schema.Boolean,
    typeValue: Schema.String
  }),
  message: FineTuneMessage
}).make({
  init: () => ({ seg: "row", width: 324, height: 96, radius: 28, opacity: 100, menuOpen: false, typeValue: "Select type" }),
  update: {
    SegChanged: ($, { value }) => $.evolve({ seg: value }),
    Scrubbed: ($, { field, value }) => $.evolve({ [field]: value } as any),
    Nudged: ($, { field, delta }) => $.evolve({ [field]: clampTo(field, $.model[field] + delta) } as any),
    Typed: ($, { field, raw }) => {
      const n = Number(raw.replace(/[^\d-]/g, ""))
      return Number.isNaN(n) ? $.model : $.evolve({ [field]: clampTo(field, n) } as any)
    },
    MenuToggled: ($) => $.evolve({ menuOpen: !$.model.menuOpen }),
    TypePicked: ($, { item }) => $.evolve({ typeValue: item, menuOpen: false })
  },
  view: (h, model) => {
    const { target, typeOptions, tabsKey, className } = h.props
    const { seg, width, height, radius, opacity, menuOpen, typeValue } = model
    const done =
      seg !== "row" || width !== 324 || height !== 96 || radius !== 28 || opacity !== 100 || typeValue !== "Select type"
    return h.div
      .attr("class", cn("relative w-full max-w-60 rounded-xl border border-border bg-card shadow-md", className))
      .children(
        // header
        h.div.attr("class", "flex items-center justify-between border-b border-border px-3 py-2").children(
          h.span.attr("class", "text-[0.8125rem] font-medium text-foreground").children(target),
          done
            ? h.span
              .key("edited")
              .attr("class", "flex items-center gap-1.5 text-[0.75rem] font-medium text-[color:var(--chart-2)]")
              .style({ animation: "bui-pop-in 250ms cubic-bezier(0.23,1,0.32,1) both" })
              .children(
                rawSvg(
                  h,
                  {
                    width: "10",
                    height: "10",
                    viewBox: "0 0 24 24",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "3",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round",
                    "aria-hidden": "true"
                  },
                  shape(h, "path", { d: "M20 6L9 17l-5-5" })
                ),
                "Edited"
              )
            : h.span.key("adjust").attr("class", "flex items-center gap-1.5").children(
              h.span
                .attr("class", "flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] border border-primary/30 bg-primary/10")
                .children(
                  rawSvg(
                    h,
                    { width: "9", height: "9", viewBox: "0 0 24 24", fill: "var(--primary)", "aria-hidden": "true" },
                    shape(h, "path", { d: "M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" })
                  )
                ),
              h.span
                .attr("class", "bg-clip-text text-[0.75rem] font-medium text-transparent")
                .style({
                  backgroundImage: "linear-gradient(90deg, var(--primary) 35%, var(--foreground) 50%, var(--primary) 65%)",
                  backgroundSize: "200% 100%",
                  animation: "bui-shimmer-text 1.4s linear infinite"
                })
                .children("Adjust")
            )
        ),
        // layout section
        h.div.attr("class", "flex flex-col gap-2 border-b border-border p-3.5").children(
          h.p.attr("class", "text-[0.7813rem] font-medium text-foreground").children("Layout"),
          layoutTabs(h, seg, tabsKey),
          h.div.attr("class", "grid min-w-0 grid-cols-2 gap-2").children(
            ScrubField(h, "width", width),
            ScrubField(h, "height", height)
          ),
          h.div.attr("class", "grid min-w-0 grid-cols-2 gap-2").children(
            ScrubField(h, "radius", radius),
            ScrubField(h, "opacity", opacity)
          )
        ),
        // interaction section
        h.div.attr("class", "flex items-center justify-between px-3.5 py-2.5").children(
          h.span.attr("class", "text-[0.75rem] text-muted-foreground").children("Type"),
          h.div.attr("class", "relative w-[7.5rem]").children(
            h.button
              .attr("type", "button")
              .attr("aria-expanded", menuOpen ? "true" : "false")
              .on("click", FineTuneMessage.MenuToggled())
              .attr(
                "class",
                cn(
                  "flex h-[1.625rem] w-full items-center justify-between rounded-md border border-border bg-muted py-1 pr-1 pl-2 transition-shadow duration-base focus-visible:outline-none",
                  menuOpen && "shadow-[0_0_0_0.0625rem_var(--primary)]"
                )
              )
              .children(
                h.span
                  .attr("class", cn("text-[0.75rem]", typeValue !== "Select type" ? "text-foreground" : "text-muted-foreground"))
                  .children(typeValue),
                rawSvg(
                  h,
                  {
                    width: "11",
                    height: "11",
                    viewBox: "0 0 24 24",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "2.5",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round",
                    class: "text-muted-foreground transition-transform duration-base",
                    "aria-hidden": "true"
                  },
                  shape(h, "path", { d: "M6 9l6 6 6-6" })
                ).style({ transform: menuOpen ? "rotate(180deg)" : "rotate(0)" })
              ),
            menuOpen
              ? h.div
                .key("menu")
                .attr("class", "absolute right-0 bottom-8 z-10 w-[7.5rem] rounded-md border border-border bg-card p-1 shadow-md")
                .style({ animation: "bui-pop-in 200ms cubic-bezier(0.23,1,0.32,1) both", transformOrigin: "bottom right" })
                .children(
                  typeOptions.map((item) =>
                    h.button
                      .key(item)
                      .attr("type", "button")
                      .on("click", FineTuneMessage.TypePicked({ item }))
                      .attr(
                        "class",
                        cn(
                          "flex h-[1.625rem] w-full items-center rounded-[0.375rem] px-2 text-left text-[0.7813rem] text-foreground transition-colors duration-fast hover:bg-muted",
                          item === typeValue && "bg-muted"
                        )
                      )
                      .children(item)
                  )
                )
              : null
          )
        )
      )
  }
})

export interface FineTuneCardOptions {
  readonly key?: string | undefined
  readonly target?: string | undefined
  readonly typeOptions?: ReadonlyArray<string> | undefined
  readonly className?: string | undefined
}

/** The inspector card. `key` must be unique on the page: it also keys the layout tabs. */
const FineTuneCard = <M>(h: Html.H<M>, options: FineTuneCardOptions = {}) => {
  const key = h.id("fine-tune-card", options.key)
  return FineTuneCardComponent(h, {
    key,
    props: {
      target: options.target ?? "Flavor card",
      typeOptions: options.typeOptions ?? ["Seasonal", "Classic", "Limited"],
      tabsKey: `${key}-tabs`,
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })
}

export { FineTuneCard }
