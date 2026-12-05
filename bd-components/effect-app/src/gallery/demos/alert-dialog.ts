import { AlertDialog, AlertDialogFooter, AlertDialogHeader } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { stateless } from "../demo.ts"

export default stateless("AlertDialogDemo", (h) =>
  h.div.class("flex gap-4").children(
    AlertDialog(h, {
      key: "discard",
      view: (a) =>
        h.div.style({ display: "contents" }).children(
          a.trigger(Button(h, { variant: "outline" })).children("Discard draft"),
          a.content()?.children(
            AlertDialogHeader(h).children(
              a.title().children("Are you absolutely sure?"),
              a.description().children(
                "This action cannot be undone. This will permanently delete your draft and remove it from our servers."
              )
            ),
            AlertDialogFooter(h).children(
              a.cancel().children("Cancel"),
              a.action().children("Continue")
            )
          )
        )
    })
  )
)
