import { Schema } from "effect"
import { Route } from "effect/ui"

export const AppRoute = Route.union({
  Index: Route.make("/"),
  Gallery: Route.make("/gallery"),
  Demo: Route.make("/gallery/:name", { params: { name: Schema.String } }),
  NotFound: Route.make("/*")
})
