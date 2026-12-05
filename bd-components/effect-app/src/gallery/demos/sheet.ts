import { Button } from "@/components/ui/button"
import { Sheet, SheetFooter, SheetHeader } from "@/components/ui/sheet"
import { stateless } from "../demo.ts"

export default stateless("SheetDemo", (h) =>
  h.div.class("flex gap-4").children(
    (["top", "right", "bottom", "left"] as const).map((side) =>
      Sheet(h, {
        key: side,
        view: (s) =>
          h.div.style({ display: "contents" }).children(
            s.trigger(Button(h, { variant: "outline" })).children(`Open ${side}`),
            s.content({ side })?.children(
              SheetHeader(h).children(
                s.title().children("Edit profile"),
                s.description().children("Make changes to your profile here. Click save when you are done.")
              ),
              h.div.class("grid gap-4 py-4 text-sm").children("Sheet body"),
              SheetFooter(h).children(
                s.close(Button(h, {}).attr("type", "submit")).children("Save changes")
              )
            )
          )
      })
    )
  )
)
