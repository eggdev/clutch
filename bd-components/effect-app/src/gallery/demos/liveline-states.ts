import "../liveline-states-clock"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Liveline, type LivelinePoint, type LivelineThemeMode } from "@/components/ui/_liveline"
import { FIXED_BASE } from "../liveline-states-clock"

const BASE_SEC = FIXED_BASE / 1000

/** One point a second, the last at the fixed clock. */
const points = (count: number, value: (i: number) => number): ReadonlyArray<LivelinePoint> =>
  Array.from({ length: count }, (_, k) => ({ time: BASE_SEC - (count - 1 - k), value: value(k) }))

const RISING = points(60, (i) => 100 + 8 * Math.sin(i * 0.35) + 3 * Math.sin(i * 1.7) + i * 0.15)
const FALLING = points(60, (i) => -3 - i * 0.07 + 0.5 * Math.sin(i * 0.5))

const Message = UiSchema.TaggedEnum({
  Theme: { dark: Schema.Boolean },
  ToggleLoading: {},
  ToggleEmpty: {}
})

/** `useDarkMode`: the `dark` class on `<html>`. */
const DarkMode = behavior("LivelineStatesDarkMode", {}, ({ send }) => {
  const update = () => send(Message.Theme({ dark: document.documentElement.classList.contains("dark") }) as never)
  update()
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
  return () => observer.disconnect()
})

const mode = (dark: boolean): LivelineThemeMode => (dark ? "dark" : "light")

export default Html.component({
  name: "LivelineStatesDemo",
  model: Schema.Struct({ dark: Schema.Boolean, loading: Schema.Boolean, empty: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ dark: false, loading: false, empty: false }),
  update: {
    Theme: ($, { dark }) => $.evolve({ dark }),
    ToggleLoading: ($) => $.evolve({ loading: !$.model.loading }),
    ToggleEmpty: ($) => $.evolve({ empty: !$.model.empty })
  },
  view: (h, model) => {
    const theme = mode(model.dark)
    const button = (label: string, message: unknown) =>
      h.button
        .class("rounded-md border border-border px-3 py-1 text-sm")
        .key(label)
        .attr("type", "button")
        .on("click", message as never)
        .children(label)
    const cell = (caption: string, chart: unknown) =>
      h.div
        .key(caption)
        .class("flex flex-col gap-1")
        .children(
          h.span.class("text-xs text-muted-foreground").children(caption),
          h.div.class("h-[190px] rounded-md border border-border p-2").children(chart as never)
        )
    return h.div
      .class("flex flex-col gap-4")
      .onMount(DarkMode({}))
      .children(
        h.div
          .class("flex gap-2")
          .children(button("Toggle loading", Message.ToggleLoading()), button("Toggle empty", Message.ToggleEmpty())),
        h.div.class("grid grid-cols-2 gap-4").children(
          cell(
            "showValue",
            Liveline(h, {
              key: "ll-show-value",
              data: RISING,
              value: RISING.at(-1)!.value,
              theme,
              showValue: true,
              formatValue: (v) => `$${v.toFixed(2)}`
            })
          ),
          cell(
            "valueMomentumColor",
            Liveline(h, {
              key: "ll-value-momentum",
              data: FALLING,
              value: FALLING.at(-1)!.value,
              theme,
              color: "#8b5cf6",
              showValue: true,
              valueMomentumColor: true,
              badge: false,
              grid: false,
              formatValue: (v) => `${v.toFixed(1)}%`
            })
          ),
          cell(
            "referenceLine",
            Liveline(h, {
              key: "ll-reference",
              data: RISING,
              value: RISING.at(-1)!.value,
              theme,
              color: "#f97316",
              fill: false,
              referenceLine: { value: 104, label: "Target" }
            })
          ),
          cell("loading", Liveline(h, { key: "ll-loading", data: [], value: 0, theme, loading: true })),
          cell(
            "empty",
            Liveline(h, { key: "ll-empty", data: [], value: 0, theme, emptyText: "No readings yet" })
          ),
          cell(
            "toggled",
            Liveline(h, {
              key: "ll-toggled",
              data: model.empty ? [] : RISING,
              value: model.empty ? 0 : RISING.at(-1)!.value,
              theme,
              color: "#10b981",
              loading: model.loading,
              referenceLine: { value: 100 }
            })
          )
        )
      )
  }
})
