import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Carousel, type CarouselApi } from "@/components/ui/carousel"

// A plugin, as `embla-carousel` plugins are written: it dims every slide but the selected one.
const dimOthers = () => ({
  name: "dimOthers",
  options: {},
  init(api: CarouselApi) {
    const paint = () =>
      api.slideNodes().forEach((node, index) => {
        node.style.opacity = index === api.selectedScrollSnap() ? "1" : "0.4"
      })
    api.on("select", paint).on("reInit", paint)
    paint()
  },
  destroy() {}
})
const plugins = [dimOthers()]

// `setApi`: the demo keeps the engine's API and calls it, as the original's callers do.
let emblaApi: CarouselApi | undefined

const Message = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number, count: Schema.Number },
  GoTo: { index: Schema.Number },
  Scrolled: {}
})

const ScrollTo = Command.make("CarouselDemoScrollTo", { args: { index: Schema.Number } }, ({ index }) =>
  Effect.sync(() => {
    emblaApi?.scrollTo(index)
  }).pipe(Effect.as(Message.Scrolled())))

const slideCard = (h: Html.H<any>, text: string) =>
  h.div.class("p-1").children(
    Card(h).children(
      CardContent(h, { className: "flex h-20 items-center justify-center p-6" }).children(
        h.span.class("text-4xl font-semibold").children(text)
      )
    )
  )

export default Html.component({
  name: "CarouselDemo",
  model: Schema.Struct({ current: Schema.Number, count: Schema.Number }),
  message: Message
}).make({
  init: () => ({ current: 0, count: 0 }),
  update: {
    Selected: ($, { index, count }) => $.evolve({ current: index + 1, count }),
    GoTo: ($, { index }) => $.run(ScrollTo.make({ index })),
    Scrolled: ($) => $.model
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-12").children(
      // `setApi`, `plugins` and a function-valued option together.
      h.div.class("mx-auto flex w-full max-w-xs flex-col gap-3").children(
        Carousel(h, {
          key: "carousel-api",
          className: "w-full",
          plugins,
          setApi: (api) => {
            emblaApi = api
          },
          onSelect: ({ index, count }) => Message.Selected({ index, count }),
          view: (c) => [
            c.content().children(
              ["A", "B", "C"].map((n) => c.item().key(`aslide-${n}`).children(slideCard(h, n)))
            ),
            c.previous(),
            c.next()
          ]
        }),
        h.p.class("text-sm text-muted-foreground").children(`Slide ${model.current} of ${model.count}`),
        h.div.class("flex gap-2").children(
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.GoTo({ index: 2 })).children("Go to last"),
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.GoTo({ index: 0 })).children("Go to first")
        )
      ),
      Carousel(h, {
        key: "carousel-no-drag",
        className: "mx-auto w-full max-w-xs",
        opts: { watchDrag: () => false },
        view: (c) => [
          c.content().children(
            ["X", "Y", "Z"].map((n) => c.item().key(`xslide-${n}`).children(slideCard(h, n)))
          ),
          c.previous(),
          c.next()
        ]
      }),
      Carousel(h, {
        key: "carousel-basic",
        className: "mx-auto w-full max-w-xs",
        view: (c) => [
          c.content().children(
            [1, 2, 3, 4, 5].map((n) =>
              c.item().key(`slide-${n}`).children(
                h.div.class("p-1").children(
                  Card(h).children(
                    CardContent(h, { className: "flex aspect-square items-center justify-center p-6" }).children(
                      h.span.class("text-4xl font-semibold").children(`${n}`)
                    )
                  )
                )
              )
            )
          ),
          c.previous(),
          c.next()
        ]
      }),
      Carousel(h, {
        key: "carousel-vertical",
        orientation: "vertical",
        opts: { align: "start" },
        className: "mx-auto w-full max-w-xs",
        view: (c) => [
          c.content({ className: "h-[200px]" }).children(
            [1, 2, 3].map((n) =>
              c.item({ className: "basis-1/2" }).key(`vslide-${n}`).children(
                h.div
                  .class("flex h-full items-center justify-center rounded-lg border border-border text-2xl font-semibold")
                  .children(`Slide ${n}`)
              )
            )
          ),
          c.previous(),
          c.next()
        ]
      })
    )
})
