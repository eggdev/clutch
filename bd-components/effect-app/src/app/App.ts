import { Schema } from "effect"
import { Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"

import { ThemeHotkey } from "@/components/theme-provider"
import { demoComponent, demoNames } from "./demos.ts"
import { AppRoute } from "./routes.ts"

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute }
})

/**
 * The gallery: an index of every component demo, and one page per demo at
 * /gallery/<name>. The demo page draws only the stage (no chrome) so the
 * side-by-side check can screenshot it against the React baseline.
 */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage
}).make({
  init: ($) => ({ route: $.props.route }),
  update: ($, message) => AppMessage.match(message, { ChangedRoute: ({ route }) => ({ route }) }),
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))
  ],
  head: () => [Head.titleTemplate((title) => `${title} · Design system`), HtmlHead.lang("en")],
  view: (h, { route }) => {
    const index = () =>
      h.main.class("p-10").children(
        h.h1.class("mb-1 text-lg font-medium").children("Design system gallery"),
        h.p.class("mb-6 text-sm text-muted-foreground").children(
          `${demoNames.length} demos. Press d to toggle dark mode.`
        ),
        h.ul.class("columns-4 gap-8 text-sm").children(
          demoNames.map((name) =>
            h.li.key(name).class("py-0.5").children(
              h.a.class("underline-offset-4 hover:underline").attr("href", AppRoute.Demo.href({ params: { name } })).children(name)
            )
          )
        )
      )
    return h.div(
      ThemeHotkey(h, {}),
      AppRoute.match(route, {
        Index: index,
        Gallery: index,
        Demo: (r) => {
          // Demos are loaded by name, so their type is opaque here; each demo
          // provides its own Layers and needs nothing from the app.
          const Demo = demoComponent(r.params.name) as
            | ((helper: unknown, options: unknown) => ReturnType<typeof h.p.attr>)
            | undefined
          return h.main.class("min-h-svh bg-background p-10 text-foreground").children(
            h.div.attr("id", "stage").class("w-[960px]").children(
              Demo === undefined
                ? h.p(`No demo named ${r.params.name}`)
                : Demo(h, {
                  key: r.params.name,
                  fallback: (result: { readonly _tag: string }) =>
                    result._tag === "Failure" ? h.p("Couldn't load the demo.") : null
                })
            )
          )
        },
        NotFound: () =>
          h.main.class("p-10").children(
            h.p.class("mb-2").children("Page not found"),
            h.a.class("text-sm underline underline-offset-4").attr("href", AppRoute.Gallery.href({})).children("All demos")
          )
      })
    )
  }
})
