/**
 * Theme handling, as next-themes does it for the original app: the class
 * strategy (`dark` on <html>), the "theme" key in localStorage, "system" by
 * default following `prefers-color-scheme`, and transitions disabled while
 * the theme switches. The first paint is set by the inline script in
 * index.html, so there is no flash.
 *
 * `ThemeHotkey` toggles light and dark with the "d" key, unless a modifier
 * is held, the key repeats, something cancelled it or focus is in a field.
 */
import { Effect, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"

export const Theme = Schema.Literals(["light", "dark", "system"])
export type Theme = typeof Theme.Type

const STORAGE_KEY = "theme"

const readTheme = (): Theme => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === "light" || stored === "dark" ? stored : "system"
  } catch {
    return "system"
  }
}

const apply = (theme: Theme, systemDark: boolean) => {
  const dark = theme === "dark" || (theme === "system" && systemDark)
  // disableTransitionOnChange: no transition runs while the class flips.
  const style = document.createElement("style")
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{-webkit-transition:none!important;-moz-transition:none!important;-o-transition:none!important;-ms-transition:none!important;transition:none!important}"
    )
  )
  document.head.appendChild(style)
  const root = document.documentElement
  root.classList.remove("light", "dark")
  if (dark) root.classList.add("dark")
  root.style.colorScheme = dark ? "dark" : "light"
  // Force a restyle, then let transitions run again.
  void window.getComputedStyle(document.body)
  setTimeout(() => document.head.removeChild(style), 1)
}

/** Stores `theme` and applies it to <html>. */
export const SetTheme = Command.make(
  "SetTheme",
  { args: { theme: Theme, systemDark: Schema.Boolean } },
  ({ systemDark, theme }) =>
    Effect.sync(() => {
      try {
        localStorage.setItem(STORAGE_KEY, theme)
      } catch {
        // Private mode: the theme still applies for this page.
      }
      apply(theme, systemDark)
      return Component.noop
    })
)

const ThemeMessage = UiSchema.TaggedEnum({
  PressedKey: { key: Schema.String },
  ChangedSystemScheme: { dark: Schema.Boolean }
})

const prefersDark = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches

/**
 * Follows the system scheme while the theme is "system", and toggles
 * between light and dark on "d".
 */
export const ThemeHotkey = Html.component({
  name: "ThemeHotkey",
  model: Schema.Struct({ theme: Theme, systemDark: Schema.Boolean }),
  message: ThemeMessage
}).make({
  init: () => ({ theme: readTheme(), systemDark: prefersDark() }),
  update: {
    PressedKey: ($) => {
      const resolved = $.model.theme === "system" ? ($.model.systemDark ? "dark" : "light") : $.model.theme
      const theme = resolved === "dark" ? "light" : "dark"
      return $.evolve({ theme }).run(SetTheme.make({ theme, systemDark: $.model.systemDark }))
    },
    ChangedSystemScheme: ($, { dark }) =>
      $.model.theme === "system"
        ? $.evolve({ systemDark: dark }).run(SetTheme.make({ theme: "system", systemDark: dark }))
        : $.evolve({ systemDark: dark })
  },
  subscriptions: () => [
    HtmlSubscription.onDocument("keydown", ({ alt, ctrl, defaultPrevented, editable, key, meta, repeat }) =>
      defaultPrevented || repeat || meta || ctrl || alt || editable || key.toLowerCase() !== "d"
        ? undefined
        : ThemeMessage.PressedKey({ key })
    ),
    HtmlSubscription.onMediaQuery("(prefers-color-scheme: dark)", (dark) =>
      ThemeMessage.ChangedSystemScheme({ dark })
    )
  ],
  view: (h) => h.text("")
})

/** The original ThemeProvider: renders its children with the hotkey in place. */
export const ThemeProvider = <M>(h: Html.H<M>, ...children: ReadonlyArray<any>) =>
  h.div.attr("style", "display:contents").children(ThemeHotkey(h, {}), ...children)
