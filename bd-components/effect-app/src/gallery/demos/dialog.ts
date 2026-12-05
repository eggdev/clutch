import { Button } from "@/components/ui/button"
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog"
import { stateless } from "../demo.ts"

const field = "col-span-3 h-9 rounded-md border border-border bg-secondary px-3 text-sm"

export default stateless("DialogDemo", (h) =>
  h.div.class("flex gap-4").children(
    Dialog(h, {
      key: "profile",
      view: (d) =>
        h.div.style({ display: "contents" }).children(
          d.trigger(Button(h, { variant: "outline" })).children("Edit profile"),
          d.content({ className: "sm:max-w-[425px]" })?.children(
            DialogHeader(h).children(
              d.title().children("Edit profile"),
              d.description().children("Make changes to your profile here. Click save when you are done.")
            ),
            h.div.class("grid gap-4 py-4").children(
              h.div.class("grid grid-cols-4 items-center gap-4").children(
                h.label.attr("for", "name").class("text-right text-sm").children("Name"),
                h.input.attrs({ id: "name", value: "Pedro Duarte", class: field })
              ),
              h.div.class("grid grid-cols-4 items-center gap-4").children(
                h.label.attr("for", "username").class("text-right text-sm").children("Username"),
                h.input.attrs({ id: "username", value: "@peduarte", class: field })
              )
            ),
            DialogFooter(h).children(
              d.close(Button(h, { variant: "outline" })).children("Cancel"),
              Button(h, { }).attr("type", "submit").children("Save changes")
            )
          )
        )
    })
  )
)
