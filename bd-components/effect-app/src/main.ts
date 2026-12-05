import "./styles/fonts.css"
import "./styles/globals.css"
import { Effect, Layer, Scheduler } from "effect"
import { Router } from "effect/ui"
import { BrowserHost, BrowserRouter } from "effect/ui/html"

import { App } from "./app/App.ts"
import { AppRoute } from "./app/routes.ts"

window.addEventListener("vite:preloadError", () => location.reload())

// Fibers resume in microtasks. The default `HtmlScheduler` runs them in
// `scheduler.postTask` tasks, so a Mount that reacts to a render (a stream of
// `changes`) ran after the DOM event's own task, up to a frame later than
// React's handler or effect would; see "React's commit latency" in
// `src/lib/motion.ts`. A message set by a continuous event (hover, scroll)
// is applied a task later on purpose, as React renders it: `src/lib/react-task.ts`.
const Microtasks = Layer.succeed(Scheduler.Scheduler, new Scheduler.MixedScheduler("sync"))

const Main = Layer.suspend(() =>
  BrowserHost.mount(App, Router.props(AppRoute), document.getElementById("app")!)
).pipe(Layer.provide(BrowserRouter.layer({ routes: AppRoute })), Layer.provide(Microtasks))

Layer.launch(Main).pipe(Effect.runFork)
