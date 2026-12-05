import { Button } from "@/components/ui/button"
import { Popover } from "@/components/ui/popover"
import { stateless } from "../demo.ts"

const field = "col-span-2 h-8 rounded-md border border-border bg-secondary px-3 text-sm"

export default stateless("PopoverDemo", (h) => {
  const simple = (key: string, label: string, text: string, className: string, position: Record<string, unknown>) =>
    Popover(h, {
      key,
      ...position,
      view: (p: any) =>
        h.div.style({ display: "contents" }).children(
          p.trigger(Button(h, { variant: "outline" })).children(label),
          p.content({ className })?.children(h.p.class("text-sm").children(text))
        )
    } as any)
  return h.div.class("flex flex-col gap-24").children(
    h.div.class("ml-80 flex gap-4").children(
      Popover(h, {
        key: "dimensions",
        view: (p) =>
          h.div.style({ display: "contents" }).children(
            p.trigger(Button(h, { variant: "outline" })).children("Open popover"),
            p.content()?.children(
              h.div.class("grid gap-4").children(
                h.div.class("space-y-2").children(
                  h.h4.class("font-medium leading-none").children("Dimensions"),
                  h.p.class("text-sm text-muted-foreground").children("Set the dimensions for the layer.")
                ),
                h.div.class("grid gap-2").children(
                  h.div.class("grid grid-cols-3 items-center gap-4").children(
                    h.label.attr("for", "width").class("text-sm").children("Width"),
                    h.input.attrs({ id: "width", value: "100%", class: field })
                  ),
                  h.div.class("grid grid-cols-3 items-center gap-4").children(
                    h.label.attr("for", "height").class("text-sm").children("Height"),
                    h.input.attrs({ id: "height", value: "25px", class: field })
                  )
                )
              )
            )
          )
      }),
      simple("right-end", "Right end", "Placed to the right, aligned to the end.", "w-56", { side: "right", align: "end" }),
      simple("left", "Left", "Placed to the left, centered.", "w-56", { side: "left" }),
      simple("top-flips", "Top flips", "Wants the top, flips to the bottom.", "w-56", { side: "top" })
    ),
    h.div.class("ml-80 flex gap-4").children(
      simple("top-start", "Top start", "Placed on the top, aligned to the start.", "w-56", { side: "top", align: "start" }),
      simple("bottom-end", "Bottom end", "Aligned to the end, 12px away.", "w-56", { align: "end", sideOffset: 12 })
    ),
    Button(h, { variant: "secondary" }).class("w-fit").children("Outside")
  )
})
