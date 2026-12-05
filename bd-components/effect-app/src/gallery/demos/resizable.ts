import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { ResizablePanelGroup, type ResizablePanelHandle } from "@/components/ui/resizable"

// The sidebar panel's imperative handle, as the original's `ref` holds it.
let side: ResizablePanelHandle | null = null

const Message = UiSchema.TaggedEnum({
  Laid: { layout: Schema.Array(Schema.Number) },
  Collapsed: {},
  Expanded: {},
  Resized: { size: Schema.Number },
  Dragging: { dragging: Schema.Boolean },
  Do: { what: Schema.Literals(["collapse", "expand", "resize", "read"]) },
  Sized: { size: Schema.String },
  Done: {},
  ToggleShow: {},
  ToggleMiddle: {}
})

const Call = Command.make("ResizableDemoCall", { args: { what: Schema.String } }, ({ what }) =>
  Effect.sync(() => {
    switch (what) {
      case "collapse":
        side?.collapse()
        return Message.Done()
      case "expand":
        side?.expand()
        return Message.Done()
      case "resize":
        side?.resize(40)
        return Message.Done()
      default:
        return Message.Sized({ size: String(side?.getSize().toFixed(1)) })
    }
  }))

export default Html.component({
  name: "ResizableDemo",
  model: Schema.Struct({
    show: Schema.Boolean,
    middle: Schema.Boolean,
    layout: Schema.Array(Schema.Number),
    state: Schema.String,
    lastResize: Schema.String,
    size: Schema.String,
    dragging: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ show: true, middle: false, layout: [] as ReadonlyArray<number>, state: "-", lastResize: "-", size: "-", dragging: "no" }),
  update: {
    Laid: ($, { layout }) => $.evolve({ layout }),
    Collapsed: ($) => $.evolve({ state: "collapsed" }),
    Expanded: ($) => $.evolve({ state: "expanded" }),
    Resized: ($, { size }) => $.evolve({ lastResize: size.toFixed(1) }),
    Dragging: ($, { dragging }) => $.evolve({ dragging: dragging ? "yes" : "no" }),
    Do: ($, { what }) => $.run(Call.make({ what })),
    Sized: ($, { size }) => $.evolve({ size }),
    Done: ($) => $.model,
    ToggleShow: ($) => $.evolve({ show: !$.model.show }),
    ToggleMiddle: ($) => $.evolve({ middle: !$.model.middle })
  },
  view: (h, model) => {
    const label = (text: string) =>
      h.div.class("flex h-full items-center justify-center p-6").children(h.span.class("font-semibold").children(text))
    const small = (text: string) => h.div.class("flex h-full items-center justify-center text-sm").children(text)
    return h.div.class("flex flex-col gap-8").children(
      ResizablePanelGroup(h, {
        key: "main",
        direction: "horizontal",
        className: "min-h-[200px] max-w-md rounded-lg border",
        view: (g) => [
          g.panel({ defaultSize: 50 }).children(label("One")),
          g.handle({ withHandle: true }),
          g.panel({ defaultSize: 50 }).children(
            ResizablePanelGroup(h, {
              key: "nested",
              direction: "vertical",
              view: (n) => [
                n.panel({ defaultSize: 25 }).children(label("Two")),
                n.handle(),
                n.panel({ defaultSize: 75 }).children(label("Three"))
              ]
            })
          )
        ]
      }),
      ResizablePanelGroup(h, {
        key: "split",
        direction: "horizontal",
        className: "h-24 rounded-lg border",
        view: (g) => [
          g.panel({ defaultSize: 30, minSize: 20 }).children(small("Sidebar")),
          g.handle(),
          g.panel({ defaultSize: 70 }).children(small("Content"))
        ]
      }),
      // autoSaveId, the callbacks and the imperative handle.
      h.div.class("flex flex-col gap-2").children(
        h.div.class("flex flex-wrap gap-2").children(
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.Do({ what: "collapse" })).children("Collapse sidebar"),
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.Do({ what: "expand" })).children("Expand sidebar"),
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.Do({ what: "resize" })).children("Resize to 40"),
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.Do({ what: "read" })).children("Read size"),
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.ToggleShow()).children(
            model.show ? "Hide group" : "Show group"
          )
        ),
        model.show
          ? ResizablePanelGroup(h, {
            key: "persist",
            direction: "horizontal",
            autoSaveId: "demo-persist",
            onLayout: (layout) => Message.Laid({ layout }),
            className: "h-24 rounded-lg border",
            view: (g) => [
              g.panel({
                id: "side",
                order: 1,
                defaultSize: 30,
                minSize: 15,
                collapsible: true,
                collapsedSize: 4,
                onCollapse: () => Message.Collapsed(),
                onExpand: () => Message.Expanded(),
                onResize: (size) => Message.Resized({ size }),
                ref: (handle) => {
                  side = handle
                }
              }).children(small("Sidebar")),
              g.handle({
                id: "side-handle",
                withHandle: true,
                onDragging: (dragging) => Message.Dragging({ dragging })
              }),
              g.panel({ id: "main", order: 2, defaultSize: 70 }).children(small("Content"))
            ]
          })
          : h.div
            .class("flex h-24 items-center justify-center rounded-lg border text-sm text-muted-foreground")
            .children("Group hidden"),
        h.p.class("text-sm text-muted-foreground").children(
          `Layout: ${model.layout.map((value) => value.toFixed(1)).join(", ") || "-"}`
        ),
        h.p.class("text-sm text-muted-foreground").children(
          `Sidebar: ${model.state}, last resize ${model.lastResize}, dragging ${model.dragging}`
        ),
        h.p.class("text-sm text-muted-foreground").children(`Size: ${model.size}`)
      ),
      // `order`: a panel that comes and goes, with a layout saved for each set of panels, and `tagName`.
      h.div.class("flex flex-col gap-2").children(
        Button(h, { variant: "outline", size: "sm", className: "w-fit" }).on("click", Message.ToggleMiddle()).children(
          model.middle ? "Hide middle" : "Show middle"
        ),
        ResizablePanelGroup(h, {
          key: "dynamic",
          direction: "horizontal",
          autoSaveId: "demo-dynamic",
          tagName: "section",
          className: "h-24 rounded-lg border",
          view: (g) => [
            g.panel({ id: "d-left", order: 1, defaultSize: 40, tagName: "section" }).children(small("Left")),
            ...(model.middle
              ? [
                g.handle({ id: "d-h1" }),
                g.panel({ id: "d-mid", order: 2, defaultSize: 20, minSize: 10 }).children(small("Middle"))
              ]
              : []),
            g.handle({ id: "d-h2" }),
            g.panel({ id: "d-right", order: 3 }).children(small("Right"))
          ]
        })
      )
    )
  }
})
