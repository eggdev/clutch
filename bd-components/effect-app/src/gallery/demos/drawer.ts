import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Drawer, DrawerFooter, DrawerHeader } from "@/components/ui/drawer"

const rows = Array.from({ length: 12 }, (_, i) => `Activity ${i + 1}`)

const SnapPoint = Schema.NullOr(Schema.Union([Schema.Number, Schema.String]))

const Message = UiSchema.TaggedEnum({
  Snapped: { snap: SnapPoint }
})

export default Html.component({
  name: "DrawerDemo",
  model: Schema.Struct({ snap: SnapPoint }),
  message: Message
}).make({
  init: () => ({ snap: "200px" as number | string | null }),
  update: {
    Snapped: ($, { snap }) => $.evolve({ snap })
  },
  view: (h, model) =>
    h.div.attr("data-vaul-drawer-wrapper", "").class("flex min-h-[600px] flex-wrap content-start gap-4 bg-background p-6").children(
      Drawer(h, {
        key: "goal",
        view: (d) =>
          h.span.style({ display: "contents" }).children(
            d.trigger(Button(h, { variant: "outline" })).children("Open Drawer"),
            d.content()?.children(
              h.div.class("mx-auto w-full max-w-sm").children(
                DrawerHeader(h).children(
                  d.title().children("Move Goal"),
                  d.description().children("Set your daily activity goal.")
                ),
                h.div.class("p-4 pb-0").children(
                  h.div.class("flex items-center justify-center space-x-2").children(
                    h.div.class("text-center").children(
                      h.div.class("text-7xl font-bold tracking-tighter").children("350"),
                      h.div.class("text-[0.70rem] uppercase text-muted-foreground").children("Calories/day")
                    )
                  )
                ),
                DrawerFooter(h).children(
                  Button(h, {}).children("Submit"),
                  d.close(Button(h, { variant: "outline" })).children("Cancel")
                )
              )
            )
          )
      }),
      Drawer(h, {
        key: "right",
        direction: "right",
        view: (d) =>
          h.span.style({ display: "contents" }).children(
            d.trigger(Button(h, { variant: "outline" })).children("Open right"),
            d.content({
              className: "inset-y-0 right-0 left-auto bottom-auto mt-0 h-full w-80 rounded-none rounded-l-[1.25rem] border-l border-t-0"
            })?.children(
              DrawerHeader(h).children(
                d.title().children("Activity"),
                d.description().children("Everything from this week.")
              ),
              h.div.class("flex-1 overflow-y-auto px-6 text-sm").children(
                rows.map((row) => h.div.class("border-b py-3").children(row))
              ),
              DrawerFooter(h).children(d.close(Button(h, { variant: "outline" })).children("Close"))
            )
          )
      }),
      // Snap points, with the active one controlled, and vaul's handle (a click cycles the points).
      Drawer(h, {
        key: "snap",
        snapPoints: ["200px", 0.6, 1],
        activeSnapPoint: model.snap,
        onSnapPointChange: (snap) => Message.Snapped({ snap }),
        view: (d) =>
          h.span.style({ display: "contents" }).children(
            d.trigger(Button(h, { variant: "outline" })).children("Open snap points"),
            d.content({ className: "mt-0 h-full max-h-[97%]" })?.children(
              d.handle({ className: "mt-3 mb-2" }),
              DrawerHeader(h).children(
                d.title().children("Snap points"),
                d.description().children(`Snap: ${String(model.snap)}`)
              ),
              h.div.class("flex gap-2 px-6").children(
                Button(h, { variant: "outline", size: "sm" }).on("click", Message.Snapped({ snap: 0.6 })).children("Half"),
                Button(h, { variant: "outline", size: "sm" }).on("click", Message.Snapped({ snap: 1 })).children("Full"),
                d.close(Button(h, { variant: "outline", size: "sm" })).children("Close")
              ),
              h.div.class("flex-1 px-6 pt-4 text-sm").children(rows.map((row) => h.div.class("border-b py-3").children(row)))
            )
          )
      }),
      // A drawer inside a drawer: the parent steps back while the nested one is open.
      Drawer(h, {
        key: "parent",
        view: (d) =>
          h.span.style({ display: "contents" }).children(
            d.trigger(Button(h, { variant: "outline" })).children("Open parent"),
            d.content()?.children(
              h.div.class("mx-auto w-full max-w-sm").children(
                DrawerHeader(h).children(
                  d.title().children("Parent drawer"),
                  d.description().children("Open the nested drawer from here.")
                ),
                DrawerFooter(h).children(
                  d.nested({
                    key: "nested",
                    view: (n: any) =>
                      h.span.style({ display: "contents" }).children(
                        n.trigger(Button(h, {})).children("Open nested"),
                        n.content({ className: "mt-24 h-[40%]" })?.children(
                          h.div.class("mx-auto w-full max-w-sm").children(
                            DrawerHeader(h).children(
                              n.title().children("Nested drawer"),
                              n.description().children("Drag it away or close it.")
                            ),
                            DrawerFooter(h).children(n.close(Button(h, { variant: "outline" })).children("Done"))
                          )
                        )
                      )
                  }),
                  d.close(Button(h, { variant: "outline" })).children("Close parent")
                )
              )
            )
          )
      }),
      // `handleOnly`: only the handle drags.
      Drawer(h, {
        key: "handle-only",
        handleOnly: true,
        view: (d) =>
          h.span.style({ display: "contents" }).children(
            d.trigger(Button(h, { variant: "outline" })).children("Open handle only"),
            d.content()?.children(
              d.handle({ className: "mt-3 mb-2" }),
              h.div.class("mx-auto w-full max-w-sm").children(
                DrawerHeader(h).children(
                  d.title().children("Handle only"),
                  d.description().children("Only the handle drags this drawer.")
                ),
                DrawerFooter(h).children(d.close(Button(h, { variant: "outline" })).children("Close"))
              )
            )
          )
      })
    )
})
