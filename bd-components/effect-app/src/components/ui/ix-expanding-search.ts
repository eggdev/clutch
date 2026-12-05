import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, freeze } from "./_motion-small.ts"
import { motion, reducedMotion } from "@/lib/motion"

const DISCLOSE = { type: "spring", stiffness: 380, damping: 38, mass: 0.7 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const INSTANT = { duration: 0 } as const

const COLLAPSED = 40
const TEXT_LEFT = 34
const CLEAR_SLOT = 35
const COUNT_SLOT = 38
const ANNOUNCE_DELAY = 500

const SearchMessage = UiSchema.TaggedEnum({
  ChangedQuery: { value: Schema.String },
  SetOpen: { open: Schema.Boolean },
  SetFocused: { focused: Schema.Boolean },
  Tracked: { width: Schema.Number },
  Announced: { text: Schema.String },
  Searched: { value: Schema.String },
  Submitted: { value: Schema.String }
})

export const ExpandingSearchEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Searched: { value: Schema.String },
  Submitted: { value: Schema.String },
  OpenChanged: { open: Schema.Boolean }
})

/**
 * The DOM side of `useExpandingSearch` and the component: expand and
 * collapse from the trigger, the clear button, Escape and Enter, focus
 * tracking with collapse on blur, the debounced search, the track's width and
 * the delayed live-region text.
 */
const Wire = behavior(
  "ExpandingSearchWire",
  {
    open: Schema.Boolean,
    query: Schema.String,
    resultCount: Schema.Number,
    collapseOnBlur: Schema.Boolean,
    disabled: Schema.Boolean,
    debounce: Schema.Number
  },
  ({ node, args, send }) => {
    const message = (m: unknown) => send(m as never)
    let current = args
    let isOpen = args.open
    let timer: ReturnType<typeof setTimeout> | undefined
    const input = () => node.querySelector<HTMLInputElement>("input[type=search]")
    const trigger = () => node.querySelector<HTMLButtonElement>(":scope > button[aria-expanded]")
    const shell = () => node.firstElementChild as HTMLElement | null

    const setOpen = (next: boolean) => {
      if (isOpen === next) return
      isOpen = next
      message(SearchMessage.SetOpen({ open: next }))
    }
    const commit = (next: string) => {
      message(SearchMessage.ChangedQuery({ value: next }))
      schedule(next)
    }
    const schedule = (next: string) => {
      if (timer !== undefined) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        message(SearchMessage.Searched({ value: next }))
      }, current.debounce)
    }
    const flush = () => {
      if (timer === undefined) return
      clearTimeout(timer)
      timer = undefined
      message(SearchMessage.Searched({ value: input()?.value ?? "" }))
    }
    const expand = () => {
      if (current.disabled) return
      setOpen(true)
      input()?.focus()
    }
    const collapse = (returnFocus = false) => {
      setOpen(false)
      if (returnFocus) trigger()?.focus()
    }

    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null
      if (target === null) return
      if (trigger()?.contains(target)) {
        expand()
        return
      }
      const clear = target.closest("button[aria-label='Clear search']")
      if (clear !== null && node.contains(clear)) {
        commit("")
        input()?.focus()
      }
    }
    const onMouseDown = (event: MouseEvent) => {
      const box = shell()
      if (box === null || event.target !== box) return
      event.preventDefault()
      if (isOpen) input()?.focus()
    }
    const onInput = (event: Event) => {
      if (event.target === input()) schedule((event.target as HTMLInputElement).value)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target !== input()) return
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        if ((input()?.value ?? "").length > 0) {
          commit("")
          return
        }
        collapse(true)
        return
      }
      if (event.key === "Enter") {
        event.preventDefault()
        flush()
        message(SearchMessage.Submitted({ value: input()?.value ?? "" }))
      }
    }
    const onFocusIn = (event: FocusEvent) => {
      message(SearchMessage.SetFocused({ focused: true }))
      if (event.target === input()) setOpen(true)
    }
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (next instanceof Node && node.contains(next)) return
      message(SearchMessage.SetFocused({ focused: false }))
      if (!current.collapseOnBlur) return
      if (!document.hasFocus()) return
      if ((input()?.value ?? "").length > 0) return
      setOpen(false)
    }
    const listeners: ReadonlyArray<readonly [string, (event: any) => void]> = [
      ["click", onClick],
      ["mousedown", onMouseDown],
      ["input", onInput],
      ["keydown", onKeyDown],
      ["focusin", onFocusIn],
      ["focusout", onFocusOut]
    ]
    for (const [name, f] of listeners) node.addEventListener(name, f)

    const read = (width: number) => message(SearchMessage.Tracked({ width }))
    read(node.getBoundingClientRect().width)
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]
      if (box) read(box.contentRect.width)
    })
    observer.observe(node)

    // The live region follows the query, half a second after it settles.
    let announce: ReturnType<typeof setTimeout> | undefined
    const announceLater = () => {
      if (announce !== undefined) clearTimeout(announce)
      const { open, query, resultCount } = current
      announce = setTimeout(() => {
        if (!open || query.length === 0 || resultCount < 0) {
          message(SearchMessage.Announced({ text: "" }))
          return
        }
        message(
          SearchMessage.Announced({
            text: `${resultCount} ${resultCount === 1 ? "result" : "results"} for ${query}`
          })
        )
      }, ANNOUNCE_DELAY)
    }
    announceLater()

    return Object.assign(
      () => {
        for (const [name, f] of listeners) node.removeEventListener(name, f)
        observer.disconnect()
        if (timer !== undefined) clearTimeout(timer)
        if (announce !== undefined) clearTimeout(announce)
      },
      {
        update: (next: typeof args) => {
          const before = current
          current = next
          isOpen = next.open
          if (before.open !== next.open || before.query !== next.query || before.resultCount !== next.resultCount) {
            announceLater()
          }
        }
      }
    )
  },
  { restart: "update" }
)

const SearchState = Html.component({
  name: "ExpandingSearch",
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    debounce: Schema.Number,
    collapseOnBlur: Schema.Boolean,
    disabled: Schema.Boolean,
    resultCount: Schema.optional(Schema.Number)
  }),
  model: Schema.Struct({
    query: Schema.String,
    open: Schema.Boolean,
    focused: Schema.Boolean,
    track: Schema.Number,
    announced: Schema.String
  }),
  message: SearchMessage,
  events: ExpandingSearchEvents
}).make({
  init: ($) => ({
    query: $.props.defaultValue ?? "",
    open: $.props.defaultOpen ?? false,
    focused: false,
    track: 0,
    announced: ""
  }),
  update: {
    ChangedQuery: ($, { value }) =>
      $.props.value === undefined
        ? $.evolve({ query: value }).emit(ExpandingSearchEvents.Changed({ value }))
        : $.emit(ExpandingSearchEvents.Changed({ value })),
    SetOpen: ($, { open }) =>
      $.props.open === undefined
        ? $.evolve({ open }).emit(ExpandingSearchEvents.OpenChanged({ open }))
        : $.emit(ExpandingSearchEvents.OpenChanged({ open })),
    SetFocused: ($, { focused }) => $.model.focused === focused ? $.model : $.evolve({ focused }),
    Tracked: ($, { width }) => Math.abs($.model.track - width) < 0.5 ? $.model : $.evolve({ track: width }),
    Announced: ($, { text }) => $.model.announced === text ? $.model : $.evolve({ announced: text }),
    Searched: ($, { value }) => $.emit(ExpandingSearchEvents.Searched({ value })),
    Submitted: ($, { value }) => $.emit(ExpandingSearchEvents.Submitted({ value }))
  },
  parts: (p, model) => {
    const query = p.props.value ?? model.query
    const open = p.props.open ?? model.open
    return {
      query,
      open,
      focused: model.focused,
      track: model.track,
      announced: model.announced,
      root: p.part((b) =>
        b.onMount(
          Wire({
            open,
            query,
            resultCount: p.props.resultCount ?? -1,
            collapseOnBlur: p.props.collapseOnBlur,
            disabled: p.props.disabled,
            debounce: p.props.debounce
          })
        )
      ),
      input: p.part((b: any) => b.on("input", ({ value }: { readonly value: string }) => SearchMessage.ChangedQuery({ value })))
    }
  }
})

export interface ExpandingSearchOptions<M> {
  readonly key?: string | undefined
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  readonly onSearch?: ((value: string) => M | undefined) | undefined
  readonly onSubmit?: ((value: string) => M | undefined) | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly debounce?: number | undefined
  readonly collapseOnBlur?: boolean | undefined
  readonly disabled?: boolean | undefined
  readonly label?: string | undefined
  readonly placeholder?: string | undefined
  readonly resultCount?: number | undefined
  readonly align?: "left" | "right" | undefined
  readonly className?: string | undefined
}

/**
 * A search field that collapses to an icon and expands on press. Returns the
 * `role="search"` root.
 */
export const ExpandingSearch = <M, C extends View.Content<M, any> = never>(
  h: Html.H<M>,
  options: ExpandingSearchOptions<M>
) => {
  const uid = h.id("expanding-search", options.key)
  const inputId = `${uid}-field`
  const liveId = `${uid}-live`
  const reduced = reducedMotion()
  const {
    label = "Search",
    placeholder = "Search",
    resultCount,
    align = "right",
    className = ""
  } = options
  return SearchState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      debounce: options.debounce ?? 220,
      collapseOnBlur: options.collapseOnBlur ?? true,
      disabled: options.disabled ?? false,
      ...(resultCount === undefined ? {} : { resultCount })
    },
    onEmit: {
      Changed: ({ value }) => options.onChange?.(value),
      Searched: ({ value }) => options.onSearch?.(value),
      Submitted: ({ value }) => options.onSubmit?.(value),
      OpenChanged: ({ open }) => options.onOpenChange?.(open)
    },
    view: (search: any) => {
      const { open, focused, query, track, announced } = search
      const expanded = Math.max(COLLAPSED, track)
      const rightInset = CLEAR_SLOT + (resultCount === undefined ? 0 : COUNT_SLOT)
      const inner = Math.max(0, expanded - TEXT_LEFT - rightInset)
      const filled = query.length > 0
      const shellMotion = reduced ? INSTANT : DISCLOSE
      const fadeMotion = reduced ? INSTANT : CROSSFADE
      const cellMotion = reduced ? INSTANT : CELL

      const shell = {
        initial: false as const,
        animate: { width: open ? expanded : COLLAPSED },
        transition: shellMotion
      }
      const field = {
        initial: false as const,
        animate: { opacity: open ? 1 : 0 },
        transition: reduced ? INSTANT : { ...CROSSFADE, delay: open ? 0.06 : 0 }
      }
      const tools = { initial: false as const, animate: { opacity: open ? 1 : 0 }, transition: fadeMotion }
      const clear = {
        initial: false as const,
        animate: { opacity: filled ? 1 : 0, scale: filled ? 1 : 0.86 },
        transition: cellMotion
      }
      const lead = {
        initial: false as const,
        animate: { x: align === "right" && open ? -(expanded - COLLAPSED) : 0 },
        transition: shellMotion
      }
      const first = (name: string, o: { readonly animate: any }) =>
        freeze(uid, name, () => {
          const style: Record<string, string> = {}
          const a = o.animate
          if ("width" in a) style.width = `${a.width}px`
          if ("opacity" in a) style.opacity = String(a.opacity)
          const transforms: Array<string> = []
          if ("x" in a) transforms.push(`translateX(${a.x}px)`)
          if ("scale" in a) transforms.push(`scale(${a.scale})`)
          if (transforms.length > 0) style.transform = transforms.join(" ")
          return style
        })

      return search.root(
        h.div
          .attr("role", "search")
          .attr("class", `relative h-10 w-full ${className}`)
      ).children(
        h.div
          .attr(
            "class",
            `absolute inset-y-0 ${
              align === "right" ? "right-0" : "left-0"
            } overflow-hidden rounded-lg border-2 transition-[background-color,border-color,box-shadow] duration-fast ${
              focused ? "border-ring bg-card" : "border-border bg-muted"
            }`
          )
          .style(first("shell", shell))
          .onMount(motion(shell))
          .children(
            search.input(
              h.input
                .attr("id", inputId)
                .attr("type", "search")
                .attr("placeholder", placeholder)
                .attr("aria-label", label)
                .attr("aria-describedby", liveId)
                .attr("autocomplete", "off")
                .attr("spellcheck", "false")
                .attr("enterkeyhint", "search")
                .attr("tabindex", open ? "0" : "-1")
                .attr("disabled", options.disabled ? "" : undefined)
                .value(query)
                .attr(
                  "class",
                  "absolute inset-y-0 bg-transparent text-[0.8125rem] leading-9 text-foreground outline-none focus-visible:outline-none placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
                )
                .style({ ...first("field", field), width: `${inner}px`, left: `${TEXT_LEFT}px` })
                .onMount(motion(field))
            ),
            h.div
              .attr("class", "pointer-events-none absolute inset-y-0 right-[0.4375rem] flex items-center gap-1.5")
              .style(first("tools", tools))
              .onMount(motion(tools))
              .children(
                resultCount === undefined
                  ? null
                  : h.span
                    .attr("aria-hidden", "true")
                    .attr(
                      "class",
                      "w-8 truncate text-right font-mono text-[0.5938rem] tabular-nums text-muted-foreground"
                    )
                    .children(filled ? String(resultCount) : ""),
                h.button
                  .attr("type", "button")
                  .attr("tabindex", open && filled ? "0" : "-1")
                  .attr("aria-label", "Clear search")
                  .attr("aria-controls", inputId)
                  .attr(
                    "class",
                    `grid size-[1.375rem] place-items-center rounded-md text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
                      open && filled ? "pointer-events-auto" : ""
                    }`
                  )
                  .style(first("clear", clear))
                  .onMount(motion(clear))
                  .children(
                    h.svg
                      .attrs({ width: "11", height: "11", viewBox: "0 0 11 11", fill: "none", "aria-hidden": "true" })
                      .children(
                        h.path.attrs({
                          d: "M1.7 1.7 L9.3 9.3 M9.3 1.7 L1.7 9.3",
                          stroke: "currentColor",
                          "stroke-width": "1.5",
                          "stroke-linecap": "round"
                        })
                      )
                  )
              )
          ),
        h.button
          .attr("type", "button")
          .attr("disabled", options.disabled ? "" : undefined)
          .attr("tabindex", open ? "-1" : "0")
          .attr("aria-expanded", open ? "true" : "false")
          .attr("aria-label", label)
          .attr("aria-controls", inputId)
          .attr(
            "class",
            `absolute inset-y-0 z-10 grid w-10 place-items-center rounded-md text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 disabled:opacity-50 ${
              align === "right" ? "right-0" : "left-0"
            } ${open ? "pointer-events-none" : ""}`
          )
          .style(first("lead", lead))
          .onMount(motion(lead))
          .children(
            h.svg
              .attrs({ width: "15", height: "15", viewBox: "0 0 15 15", fill: "none", "aria-hidden": "true" })
              .children(
                h.circle.attrs({ cx: "6.4", cy: "6.4", r: "4.5", stroke: "currentColor", "stroke-width": "1.4" }),
                h.path.attrs({
                  d: "M9.8 9.8 L13.2 13.2",
                  stroke: "currentColor",
                  "stroke-width": "1.4",
                  "stroke-linecap": "round"
                })
              )
          ),
        h.span.attr("id", liveId).attr("aria-live", "polite").attr("class", "sr-only").children(announced)
      )
    }
  })
}
