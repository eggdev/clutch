import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Check, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { clamp, dataHues, FocusWhen, scrollContainerTo, Shell, smoothstep } from "./_motion-kit"

// Exploded view: scroll the frame and a phone screen tilts back, pulls apart
// into five layers, labels each one and gives it focus in turn, then closes
// again. Scroll position is the only input: the tilt, the spread, the labels
// and the dimming are all computed from how far the frame has scrolled.
//
// Keyboard: the frame scrolls with the arrow, Page and Home/End keys; the
// seven step buttons jump to a step (the arrow keys move between them); once
// the labels have appeared each is a stop of its own, and Arrow keys move
// from layer to layer and scroll to it.

// -----------------------------------------------------------------------------
// Data
// -----------------------------------------------------------------------------

interface Step {
  readonly label: string
  /** Scroll position as a fraction of the scroll range. */
  readonly at: number
  readonly text: string
}

const steps: ReadonlyArray<Step> = [
  { label: "Screen", at: 0, text: "The takings screen a clinic owner opens each morning." },
  { label: "Tilt", at: 0.2, text: "The screen tips back so its depth shows." },
  { label: "Spread", at: 0.36, text: "Five layers pull apart, each with its own job." },
  { label: "Takings", at: 0.47, text: "The total sits above the surface, with its week and month switch." },
  { label: "Chart", at: 0.57, text: "The chart gives each day a bar, so a slow day stands out." },
  { label: "Payments", at: 0.67, text: "Recent payments and the live notice sit nearest the eye." },
  { label: "Together", at: 1, text: "The layers close and the screen stands up again." }
]

interface Layer {
  readonly name: string
  readonly blurb: string
  /** Where the label sits on the layer, as a Tailwind class. */
  readonly spot: string
  /** The scroll fraction that brings this layer into focus. */
  readonly at: number
}

const layers: ReadonlyArray<Layer> = [
  { name: "Surface", blurb: "The background, the status bar and the clinic's name.", spot: "bottom-6", at: 0.41 },
  { name: "Weekly takings", blurb: "This week's takings, $4,820, with a switch between week and month.", spot: "top-14", at: 0.47 },
  { name: "Day by day", blurb: "A bar chart of each day's takings, highest on Monday.", spot: "top-36", at: 0.57 },
  { name: "Recent payments", blurb: "The last three card payments with the patient and the visit.", spot: "top-60", at: 0.67 },
  { name: "Live notice", blurb: "A notice that a deposit just arrived.", spot: "bottom-2", at: 0.735 }
]

const days = [
  { day: "M", value: 80 },
  { day: "T", value: 73.04347826086956 },
  { day: "W", value: 53.04347826086956 },
  { day: "T", value: 67.82608695652173 },
  { day: "F", value: 60.86956521739131 },
  { day: "S", value: 48.69565217391305 },
  { day: "S", value: 35.65217391304348 }
]

const payments = [
  { who: "M. Hale", what: "Physio follow-up", amount: "$45" },
  { who: "R. Osei", what: "First consult", amount: "$70" },
  { who: "J. Lund", what: "Sports massage", amount: "$55" }
]

// -----------------------------------------------------------------------------
// How far the frame has scrolled decides everything
// -----------------------------------------------------------------------------

const TILT = 52
const TURN = -32
const SHRINK = 0.12
const SPREAD = 5
const RAISE = 1.2
const DIM = 0.4

// Where each layer's label starts to appear, as a fraction of the scroll range.
const LABEL_FROM = [0.33, 0.356, 0.381, 0.404, 0.431]
const LABEL_SPAN = 0.058
// Which layer has focus: the layer's number for p in [from, to), else none.
const FOCUS_EDGES = [0.44, 0.547, 0.65, 0.708, 0.762]

/** The frame's whole look at scroll fraction `p`. */
export const sceneAt = (p: number) => {
  const away = 1 - smoothstep(0.85, 0.99, p)
  const tilt = smoothstep(0.08, 0.25, p) * away
  const spread = smoothstep(0.205, 0.37, p) * (1 - smoothstep(0.79, 0.93, p))
  const focus = p < FOCUS_EDGES[0]! || p >= FOCUS_EDGES[4]! ? -1 : FOCUS_EDGES.findIndex((edge, i) => i < 4 && p < FOCUS_EDGES[i + 1]!) + 1
  const fade = 1 - smoothstep(0.768, 0.82, p)
  return {
    tilt: TILT * tilt,
    turn: TURN * tilt,
    size: 1 - SHRINK * tilt,
    lift: layers.map((_, i) => i * SPREAD * spread + (i === focus ? RAISE : 0)),
    shade: layers.map((_, i) => (focus < 0 || i === 0 || i === focus ? 1 : DIM)),
    label: layers.map((_, i) => smoothstep(LABEL_FROM[i]!, LABEL_FROM[i]! + LABEL_SPAN, p) * fade),
    focus,
    // The step nearest to p is the current one.
    step: steps.reduce((best, s, i) => (Math.abs(s.at - p) < Math.abs(steps[best]!.at - p) ? i : best), 0)
  }
}

// -----------------------------------------------------------------------------
// Messages and behavior
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Scrolled: { step: Schema.Number, focus: Schema.Number },
  StepChosen: { step: Schema.Number, focus: Schema.Boolean },
  LayerChosen: { layer: Schema.Number }
})

/**
 * Reads the frame's scroll position and writes the scene's CSS variables
 * straight onto the stage and layers (no render per frame), and reports the
 * current step and focused layer when they change. A new `requestN` scrolls
 * the frame to `requestP`. Each layer's label is a stop of the Tab order
 * once it has appeared, and the arrow keys walk between labels.
 */
const Scene = behavior(
  "ExplodedViewScene",
  { requestN: Schema.Number, requestP: Schema.Number },
  ({ node, args, send }) => {
    const stage = node.querySelector<HTMLElement>("[data-stage]")!
    const items = [...node.querySelectorAll<HTMLElement>("[data-layer]")]
    const chips = items.map((item) => item.querySelector<HTMLElement>("[data-chip]")!)
    const labels = items.map((item) => item.querySelector<HTMLElement>("[data-label]")!)
    let step = -1
    let focus = -2
    let requestN = args.requestN

    const range = () => Math.max(1, node.scrollHeight - node.clientHeight)
    const fraction = () => node.scrollTop / range()

    const paint = () => {
      const scene = sceneAt(fraction())
      stage.style.setProperty("--tilt", `${scene.tilt}deg`)
      stage.style.setProperty("--turn", `${scene.turn}deg`)
      stage.style.setProperty("--size", String(scene.size))
      items.forEach((item, i) => {
        item.style.setProperty("--lift", `${scene.lift[i]}rem`)
        item.style.setProperty("--shade", String(scene.shade[i]))
        labels[i]!.style.setProperty("--label", String(scene.label[i]))
        chips[i]!.tabIndex = scene.label[i]! > 0.5 ? 0 : -1
      })
      if (scene.step !== step || scene.focus !== focus) {
        step = scene.step
        focus = scene.focus
        send(Message.Scrolled({ step, focus }) as never)
      }
    }

    const goTo = (p: number, smooth = true) => {
      const top = clamp(p, 0, 1) * range()
      if (smooth) scrollContainerTo(node, top)
      else node.scrollTop = top
    }

    // Keys on a label: walk to another layer and scroll to it.
    const onKey = (event: KeyboardEvent) => {
      const i = chips.indexOf(event.target as HTMLElement)
      if (i < 0 || event.altKey || event.ctrlKey || event.metaKey) return
      const next =
        event.key === "ArrowDown" || event.key === "ArrowRight"
          ? Math.min(chips.length - 1, i + 1)
          : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? Math.max(0, i - 1)
          : event.key === "Home"
          ? 0
          : event.key === "End"
          ? chips.length - 1
          : event.key === "Enter" || event.key === " "
          ? i
          : -1
      if (next < 0) return
      event.preventDefault()
      event.stopPropagation()
      // The next label may still be invisible (tabindex -1): scroll first, focus it as it appears.
      chips[next]!.tabIndex = 0
      chips[next]!.focus({ preventScroll: true })
      goTo(layers[next]!.at)
    }
    const onFocusIn = (event: FocusEvent) => {
      const i = chips.indexOf(event.target as HTMLElement)
      if (i < 0) return
      // Tabbing onto a label scrolls to that layer, unless it already has focus or is the surface in view.
      const now = sceneAt(fraction())
      if (i === 0 ? now.label[0]! < 0.5 : now.focus !== i) goTo(layers[i]!.at)
    }
    node.addEventListener("scroll", paint, { passive: true })
    node.addEventListener("keydown", onKey)
    node.addEventListener("focusin", onFocusIn)
    paint()

    const cleanup = () => {
      node.removeEventListener("scroll", paint)
      node.removeEventListener("keydown", onKey)
      node.removeEventListener("focusin", onFocusIn)
    }
    cleanup.update = (next: typeof args) => {
      if (next.requestN === requestN) return
      requestN = next.requestN
      goTo(next.requestP)
    }
    return cleanup
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const SECTION = "exploded-view-title"
const LIVE = "exploded-view-live"

export const ExplodedView = Html.component({
  name: "ExplodedViewBlock",
  model: Schema.Struct({
    /** The step nearest the scroll position. */
    step: Schema.Number,
    /** The focused layer, or -1. */
    focus: Schema.Number,
    requestN: Schema.Number,
    requestP: Schema.Number,
    focusToken: Schema.Number,
    focusSelector: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ step: 0, focus: -1, requestN: 0, requestP: 0, focusToken: 0, focusSelector: "" }),
  update: {
    Scrolled: ($, { step, focus }) => $.evolve({ step, focus }),
    StepChosen: ($, { step, focus }) =>
      $.evolve({
        step,
        requestN: $.model.requestN + 1,
        requestP: steps[step]!.at,
        ...(focus ? { focusToken: $.model.focusToken + 1, focusSelector: `[data-step="${step}"]` } : {})
      }),
    LayerChosen: ($, { layer }) => $.evolve({ requestN: $.model.requestN + 1, requestP: layers[layer]!.at })
  },
  view: (h, model) => {
    const current = steps[model.step]!
    const goTo = (to: number) => Message.StepChosen({ step: clamp(to, 0, steps.length - 1), focus: true })

    const bar = (d: (typeof days)[number], i: number) =>
      h.div.key(`day-${i}`).class("flex h-full flex-1 flex-col items-center justify-end gap-1").children(
        h.span
          .class("w-full rounded-t-md")
          .style({ height: `${d.value}%`, backgroundColor: dataHues[i % dataHues.length]! }),
        h.span.class("text-xs text-muted-foreground").children(d.day)
      )

    const faces: ReadonlyArray<any> = [
      // Surface
      h.div.class("size-full rounded-3xl border border-border bg-card shadow-xl").children(
        h.div.class("flex justify-between px-4 pt-2 text-xs text-muted-foreground").children(
          h.span.children("09:41"),
          h.span.children("Harbour Street")
        )
      ),
      // Weekly takings
      h.div.class("absolute inset-x-3 top-8 flex flex-col gap-2").children(
        h.div.class("flex gap-1 self-start rounded-full bg-muted p-0.5 text-xs").children(
          h.span.class("rounded-full bg-background px-2 py-0.5 font-medium shadow-sm").children("Week"),
          h.span.class("px-2 py-0.5 text-muted-foreground").children("Month")
        ),
        h.span.class("text-xs text-muted-foreground").children("Takings this week"),
        h.span.class("text-2xl font-semibold tracking-tight").children("$4,820")
      ),
      // Day by day
      h.div.class("absolute inset-x-3 top-32 flex h-20 items-end gap-1.5").children(...days.map(bar)),
      // Recent payments
      h.ul.class("absolute inset-x-3 top-56 flex flex-col gap-1.5").children(
        ...payments.map((p) =>
          h.li.key(p.who).class("flex items-center justify-between rounded-lg bg-muted px-2 py-1.5 text-xs").children(
            h.span.class("flex flex-col").children(
              h.span.class("font-medium").children(p.who),
              h.span.class("text-muted-foreground").children(p.what)
            ),
            h.span.class("font-medium tabular-nums").children(p.amount)
          )
        )
      ),
      // Live notice
      h.div
        .class("absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-xl bg-foreground px-3 py-2 text-xs text-background shadow-lg")
        .children(Icon(h, Check, { className: "size-3.5" }), "Deposit of $30 received from A. Mistry")
    ]

    const layerEls = layers.map((layer, i) =>
      h.div
        .key(`layer-${i}`)
        .attr("data-layer", String(i))
        .class(
          "absolute inset-0 translate-z-[var(--lift,0rem)] opacity-[var(--shade,1)] transform-3d motion-safe:transition-[opacity,translate] motion-safe:duration-150"
        )
        .children(
          faces[i]!,
          h.div
            .attr("data-label", String(i))
            .class(cn("absolute left-full flex items-center opacity-[var(--label,0)]", layer.spot))
            .children(
              h.span.class("pointer-events-none block h-px w-10 origin-left scale-x-[var(--label,0)] bg-muted-foreground @md:w-16"),
              h.button
                .attr("type", "button")
                .attr("data-chip", String(i))
                .attr("tabindex", "-1")
                .attr("aria-label", `${layer.name}. ${layer.blurb}`)
                .class(
                  "ml-1 cursor-default rounded-full border border-border bg-popover px-2 py-0.5 text-xs font-medium whitespace-nowrap text-popover-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )
                .children(layer.name)
            )
        )
    )

    return Shell(h, { labelledBy: SECTION })
      .onMount(FocusWhen({ token: model.focusToken, selector: model.focusSelector }))
      .children(
        h.header.class("px-5 pt-5").children(
          h.h2.attr("id", SECTION).class("text-base font-semibold").children("Inside the takings screen"),
          h.p.class("text-sm text-muted-foreground").children("Scroll the frame to take the screen apart, layer by layer.")
        ),
        h.div
          .attr("tabindex", "0")
          .attr("role", "region")
          .attr("aria-label", "Exploded view. Scroll to move through the story.")
          .attr("aria-describedby", LIVE)
          .class(
            "relative mx-5 mt-4 h-112 overflow-y-auto scroll-fade-effect-y scrollbar-none overscroll-contain rounded-xl bg-muted/40 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )
          .onMount(Scene({ requestN: model.requestN, requestP: model.requestP }))
          .children(
            h.div.class("h-[300%]").children(
              h.div.class("sticky top-0 h-112 overflow-hidden").children(
                h.div.class("flex size-full items-center justify-center perspective-[75rem]").children(
                  h.div
                    .attr("data-stage", "")
                    .class(
                      "relative h-96 w-48 -translate-x-8 scale-[var(--size,1)] rotate-x-[var(--tilt,0deg)] rotate-z-[var(--turn,0deg)] transform-3d @md:translate-x-0"
                    )
                    .children(...layerEls)
                )
              )
            )
          ),
        h.div.class("flex flex-col gap-3 px-5 pt-3 pb-5").children(
          h.p
            .attr("id", LIVE)
            .attr("aria-live", "polite")
            .class("min-h-10 text-sm")
            .children(h.span.class("font-medium").children(`${current.label}.`), ` ${current.text}`),
          h.div
            .attr("role", "group")
            .attr("aria-label", "Jump to a step")
            .class("flex flex-wrap gap-1")
            .children(
              ...steps.map((s, i) =>
                Button(h, { variant: i === model.step ? "secondary" : "ghost" })
                  .key(`step-${i}`)
                  .class(cn("h-8 gap-1.5 border-0! px-3 font-semibold!", i !== model.step && "text-foreground!"))
                  .attr("data-step", String(i))
                  .attr("aria-current", i === model.step ? "step" : undefined)
                  .on("click", Message.StepChosen({ step: i, focus: false }))
                  .on("keydown", ({ key }: { readonly key: string }) =>
                    key === "ArrowRight" || key === "ArrowDown"
                      ? goTo(Math.min(steps.length - 1, i + 1))
                      : key === "ArrowLeft" || key === "ArrowUp"
                      ? goTo(Math.max(0, i - 1))
                      : key === "Home"
                      ? goTo(0)
                      : key === "End"
                      ? goTo(steps.length - 1)
                      : undefined
                  )
                  .children(s.label)
              )
            ),
          h.ul.class("sr-only").children(...layers.map((l) => h.li.key(l.name).children(`${l.name}: ${l.blurb}`)))
        )
      )
  }
})
