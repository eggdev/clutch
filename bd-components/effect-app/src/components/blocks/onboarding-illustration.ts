import { animate } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

// Onboarding tour: four short screens whose drawing reshapes itself from a
// folder to a badge. Seven rounded rectangles and a check mark stay in the
// drawing for the whole tour; each screen gives every one of them a new
// position, size, corner radius and opacity, and the shapes glide between
// them. Next, Back, the dots, Skip and the arrow keys all move through it.

interface Shape {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly rx: number
  readonly o: number
}

/** A shape that is not drawn: the others grow out of, and shrink back to, the middle. */
const none: Shape = { x: 100, y: 60, w: 0, h: 0, rx: 0, o: 0 }

interface Scene {
  readonly title: string
  readonly body: string
  readonly shapes: ReadonlyArray<Shape>
  /** How much of the check mark is drawn, 0 to 1. */
  readonly check: number
}

const scenes: ReadonlyArray<Scene> = [
  {
    title: "Bring your clinic in",
    body: "Import rooms, services and opening hours from the spreadsheet you already keep.",
    // A folder: back panel, tab, front panel.
    shapes: [
      { x: 60, y: 30, w: 80, h: 58, rx: 6, o: 1 },
      { x: 60, y: 22, w: 32, h: 14, rx: 4, o: 1 },
      { x: 54, y: 44, w: 92, h: 46, rx: 6, o: 1 },
      none,
      none,
      none,
      none
    ],
    check: 0
  },
  {
    title: "Forms ready on day one",
    body: "Intake and consent forms attach to each kind of visit, so patients fill them in before they arrive.",
    // Three sheets of paper, the middle one taller, with four lines of text.
    shapes: [
      { x: 50, y: 30, w: 44, h: 58, rx: 5, o: 1 },
      { x: 78, y: 20, w: 44, h: 66, rx: 5, o: 1 },
      { x: 106, y: 30, w: 44, h: 58, rx: 5, o: 1 },
      { x: 86, y: 34, w: 28, h: 3, rx: 1.5, o: 1 },
      { x: 86, y: 44, w: 20, h: 3, rx: 1.5, o: 1 },
      { x: 86, y: 54, w: 25, h: 3, rx: 1.5, o: 1 },
      { x: 86, y: 64, w: 16, h: 3, rx: 1.5, o: 1 }
    ],
    check: 0
  },
  {
    title: "Add the people who treat",
    body: "Each practitioner sets their own hours and the rooms they work from.",
    // Three heads over three pairs of shoulders.
    shapes: [
      { x: 52, y: 38, w: 18, h: 18, rx: 9, o: 1 },
      { x: 90, y: 26, w: 20, h: 20, rx: 10, o: 1 },
      { x: 130, y: 38, w: 18, h: 18, rx: 9, o: 1 },
      { x: 44, y: 60, w: 34, h: 26, rx: 13, o: 1 },
      { x: 82, y: 50, w: 36, h: 34, rx: 16, o: 1 },
      { x: 122, y: 60, w: 34, h: 26, rx: 13, o: 1 },
      none
    ],
    check: 0
  },
  {
    title: "You are ready for bookings",
    body: "Share your booking page and the first patients can pick a time tonight.",
    // A badge: two ribbon tails under a double ring with a check mark in it.
    shapes: [
      { x: 80, y: 66, w: 14, h: 32, rx: 3, o: 1 },
      { x: 106, y: 66, w: 14, h: 32, rx: 3, o: 1 },
      { x: 72, y: 18, w: 56, h: 56, rx: 28, o: 1 },
      { x: 80, y: 26, w: 40, h: 40, rx: 20, o: 1 },
      none,
      none,
      none
    ],
    check: 1
  }
]

const doneScene = {
  title: "Your tour is done",
  body: "Open the schedule from the sidebar whenever you are ready. You can replay this tour from Help."
}

/** Stroke and tinted fill for each of the seven shapes: blue, green, orange, violet, pink, then blue and green again. */
const shapeClass = [
  "stroke-blue-400 fill-blue-400/15",
  "stroke-green-400 fill-green-400/15",
  "stroke-orange-400 fill-orange-400/15",
  "stroke-violet-400 fill-violet-400/15",
  "stroke-pink-400 fill-pink-400/15",
  "stroke-blue-400 fill-blue-400/15",
  "stroke-green-400 fill-green-400/15"
] as const

const last = scenes.length - 1

// -----------------------------------------------------------------------------
// The morph
// -----------------------------------------------------------------------------

const MorphArgs = {
  x: Schema.Number,
  y: Schema.Number,
  w: Schema.Number,
  h: Schema.Number,
  rx: Schema.Number,
  o: Schema.Number,
  /** The check mark's drawn length; `-1` for a shape that is not a path. */
  d: Schema.Number
}

interface MorphValues {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly rx: number
  readonly o: number
  readonly d: number
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Glides an SVG element from where it is to the shape its arguments name,
 * every time they change. Interrupting a glide restarts it from wherever the
 * shape had got to, so a quick second click never snaps. With reduced motion
 * the shape jumps.
 */
const Morph = Mount.make("OnboardingTourMorph", { args: MorphArgs }, (node: unknown, first, changes) =>
  Effect.gen(function*() {
    if (!(node instanceof SVGElement)) {
      yield* Stream.runDrain(changes)
      return Component.noop
    }
    let now: MorphValues = first
    const write = (v: MorphValues) => {
      if (v.d < 0) {
        node.setAttribute("width", String(v.w))
        node.setAttribute("height", String(v.h))
        node.setAttribute("rx", String(v.rx))
        node.setAttribute("x", String(v.x))
        node.setAttribute("y", String(v.y))
      } else {
        node.setAttribute("stroke-dasharray", `${v.d} 1`)
      }
      node.setAttribute("opacity", String(v.o))
    }
    let controls: { stop: () => void } | undefined
    yield* Effect.addFinalizer(() => Effect.sync(() => controls?.stop()))
    yield* Stream.runForEach(changes, (next) =>
      Effect.sync(() => {
        controls?.stop()
        const from = now
        if (reducedMotion()) {
          now = next
          write(now)
          return
        }
        controls = animate(0, 1, {
          duration: 0.6,
          ease: [0.32, 0.72, 0, 1],
          onUpdate: (t: number) => {
            now = {
              x: lerp(from.x, next.x, t),
              y: lerp(from.y, next.y, t),
              w: lerp(from.w, next.w, t),
              h: lerp(from.h, next.h, t),
              rx: lerp(from.rx, next.rx, t),
              o: lerp(from.o, next.o, t),
              d: lerp(from.d, next.d, t)
            }
            write(now)
          }
        })
      })
    )
    return Component.noop
  }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Went: { index: Schema.Number },
  Next: {},
  Back: {},
  Skip: {},
  Arrow: { forward: Schema.Boolean }
})

export const OnboardingIllustration = Html.component({
  name: "OnboardingIllustration",
  model: Schema.Struct({
    step: Schema.Number,
    /** The tour has been finished or skipped. */
    done: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ step: 0, done: false }),
  update: {
    Went: ($, { index }) => $.evolve({ step: Math.min(last, Math.max(0, index)), done: false }),
    Next: ($) => {
      const { step, done } = $.model
      if (done) return $.evolve({ step: 0, done: false })
      return step < last ? $.evolve({ step: step + 1 }) : $.evolve({ done: true })
    },
    Back: ($) => ($.model.done ? $.evolve({ done: false }) : $.evolve({ step: Math.max(0, $.model.step - 1) })),
    Skip: ($) => $.evolve({ step: last, done: true }),
    Arrow: ($, { forward }) => {
      const step = $.model.step + (forward ? 1 : -1)
      return step < 0 || step > last ? $.model : $.evolve({ step, done: false })
    }
  },
  view: (h, model) => {
    const scene = scenes[model.step]!
    const finished = model.done
    const copy = finished ? doneScene : scene
    const reduced = reducedMotion()
    // The drawing is rendered once, at the first screen, and the Morph mounts
    // move it from there: a vdom attribute that changed would jump the shape
    // before the glide starts.
    const first = scenes[0]!
    const enter = { initial: reduced ? (false as const) : { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.25, ease: [0.23, 1, 0.32, 1] as const } }

    return h.section
      .class("@container mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "onboarding-illustration-title")
      .on("keydown", ({ key }) =>
        key === "ArrowRight" ? Message.Arrow({ forward: true }) : key === "ArrowLeft" ? Message.Arrow({ forward: false }) : undefined
      )
      .children(
        h.div.class("relative isolate border-b border-border px-5 pt-10 pb-4").children(
          h.span.attr("aria-hidden", "true").class("absolute inset-0 -z-10 bg-muted/40"),
          Button(h, { variant: "ghost", size: "sm", className: "absolute top-2 right-2 text-sm" })
            .attr("disabled", model.step === last ? "" : undefined)
            .on("click", Message.Skip())
            .children("Skip"),
          h.svg
            .attrs({ viewBox: "0 0 200 110", "aria-hidden": "true" })
            .attr("class", "h-40 w-full")
            .children(
              first.shapes.map((s, i) => {
                const target = scene.shapes[i]!
                return h.rect
                  .key(`shape-${i}`)
                  .attrs({
                    "stroke-width": "2",
                    width: String(s.w),
                    height: String(s.h),
                    rx: String(s.rx),
                    x: String(s.x),
                    y: String(s.y),
                    opacity: String(s.o)
                  })
                  .attr("class", shapeClass[i]!)
                  .onMount(Morph({ ...target, d: -1 }))
              }),
              h.path
                .key("check")
                .attrs({
                  d: "M88 46l8 8 16-17",
                  fill: "none",
                  "stroke-width": "3",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round",
                  pathLength: "1",
                  opacity: "0",
                  "stroke-dasharray": "0 1"
                })
                .attr("class", "stroke-green-400")
                .onMount(Morph({ x: 0, y: 0, w: 0, h: 0, rx: 0, o: scene.check, d: scene.check }))
            )
        ),
        h.div.class("flex flex-col gap-5 p-5").children(
          h.div.attr("aria-live", "polite").class("min-h-24").children(
            h.div
              .key(finished ? "done" : `step-${model.step}`)
              .class("flex flex-col gap-1.5")
              .style(firstStyle(enter))
              .onMount(motion(enter))
              .children(
                h.p.class("text-xs text-muted-foreground").children(`Step ${(finished ? last : model.step) + 1} of ${scenes.length}`),
                h.h2.attr("id", "onboarding-illustration-title").class("text-balance text-lg font-semibold").children(copy.title),
                h.p.class("text-pretty text-sm text-muted-foreground").children(copy.body)
              )
          ),
          h.div.class("flex items-center justify-between gap-3").children(
            h.div.class("flex items-center gap-1").children(
              scenes.map((s, i) => {
                const active = i === (finished ? last : model.step)
                return Button(h, { variant: "ghost", size: "icon" })
                  .key(`dot-${i}`)
                  .class(
                    "relative size-6 after:absolute after:top-1/2 after:left-1/2 after:size-10 after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']"
                  )
                  .attr("aria-label", `Step ${i + 1}: ${s.title}`)
                  .attr("aria-current", active ? "step" : undefined)
                  .on("click", Message.Went({ index: i }))
                  .children(
                    h.span
                      .attr("aria-hidden", "true")
                      .class(cn("h-1.5 rounded-full motion-safe:transition-all", active ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/40"))
                  )
              })
            ),
            h.div.class("flex items-center gap-2").children(
              Button(h, { variant: "outline", size: "sm" })
                .key("back")
                .class("text-sm")
                .attr("disabled", model.step === 0 && !finished ? "" : undefined)
                .on("click", Message.Back())
                .children("Back"),
              Button(h, { variant: "default", size: "sm" })
                .key("next")
                .class("text-sm")
                .on("click", Message.Next())
                .children(finished ? "Replay the tour" : model.step === last ? "Get started" : "Next")
            )
          )
        )
      )
  }
})

