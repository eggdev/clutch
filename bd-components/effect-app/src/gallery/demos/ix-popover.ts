import { Popover } from "@/components/ui/ix-popover"
import { stateless } from "../demo.ts"

export default stateless("IxPopoverDemo", (h) =>
  h.div.class("flex w-[640px] flex-col gap-10").children(
    h.div.class("flex flex-wrap items-center gap-3").children(
      Popover(h, {
        key: "unit",
        label: "Unit details",
        trigger: "Unit 204",
        children: h.div.class("flex w-56 flex-col gap-2 text-[0.8125rem]").children(
          h.p.class("font-medium text-foreground").children("Unit 204"),
          h.p.class("text-muted-foreground").children("Two bedrooms, 940 sq ft, available August 1."),
          h.button.class("rounded-md border border-border px-2.5 py-1 text-left text-xs").attr("type", "button").children("Save to shortlist")
        )
      }),
      Popover(h, {
        key: "parking",
        label: "Parking",
        side: "top",
        align: "start",
        trigger: "Parking flips below",
        children: h.p
          .class("w-48 text-[0.8125rem] text-muted-foreground")
          .children("This opens above its trigger when there is room, and below when there is not.")
      }),
      Popover(h, {
        key: "pets",
        label: "Pets",
        side: "right",
        align: "start",
        trigger: "Pets (right)",
        children: h.p.class("w-44 text-[0.8125rem] text-muted-foreground").children("Cats and dogs under 50 lbs are welcome.")
      }),
      Popover(h, {
        key: "hours",
        label: "Hours",
        side: "left",
        align: "end",
        trigger: "Hours (left)",
        defaultOpen: true,
        children: h.p.class("w-40 text-[0.8125rem] text-muted-foreground").children("Open daily, 10am to 5pm.")
      })
    ),
    h.p.class("text-sm text-muted-foreground").children("Press Escape or click away to dismiss a popover.")
  )
)
