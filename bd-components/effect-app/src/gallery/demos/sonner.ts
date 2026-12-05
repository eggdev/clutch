import { Button } from "@/components/ui/button"
import { Toaster, toast } from "@/components/ui/sonner"
import { stateless } from "../demo.ts"

const run = (fn: () => unknown) => () => {
  fn()
  return undefined
}

export default stateless("SonnerDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    h.div.class("flex flex-wrap gap-2").children(
      Button(h, { variant: "outline" })
        .on("click", run(() => toast("Event has been created")))
        .children("Default"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast("Pinned", { duration: 30000 })))
        .children("Pinned"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast.success("Saved", { description: "Your changes were saved.", duration: 30000 })))
        .children("Success"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast.error("Something went wrong", { description: "There was a problem with your request.", duration: 30000 })))
        .children("Error"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          run(() =>
            toast("File deleted", {
              description: "Monday, January 3rd at 6:00pm",
              duration: 30000,
              action: { label: "Undo", onClick: () => undefined }
            })
          )
        )
        .children("With action"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast.loading("Uploading")))
        .children("Loading"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast.info("Heads up", { duration: 30000 })))
        .children("Info"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          run(() =>
            toast(
              (h) => h.span.class("flex items-center gap-2").children(h.el("b").children("Rich"), " title"),
              {
                description: (h) => h.el("i").children("Italic description"),
                icon: (h) => h.span.class("text-sm").children("*"),
                duration: 30000
              }
            )
          )
        )
        .children("Rich toast"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          run(() =>
            toast.custom(
              (id) => (h) =>
                h.div.class("flex w-[356px] items-center justify-between gap-3 rounded-lg border bg-background p-4 text-sm shadow-lg").children(
                  h.span.children("Custom toast"),
                  h.button
                    .class("rounded-md border px-2 py-1 text-xs")
                    .on("click", () => {
                      toast.dismiss(id)
                      return undefined
                    })
                    .children("Dismiss custom")
                ),
              { duration: 30000 }
            )
          )
        )
        .children("Custom"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          run(() =>
            toast("Element buttons", {
              description: "Both drawn by the caller.",
              duration: 30000,
              action: (h) =>
                h.button
                  .class("ml-auto rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground")
                  .on("click", () => {
                    toast.dismiss()
                    return undefined
                  })
                  .children("Retry"),
              cancel: (h) => h.button.class("rounded-md border px-2 py-1 text-xs").children("Skip")
            })
          )
        )
        .children("Element buttons"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast.warning("Careful", { duration: 30000 })))
        .children("Warning"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast("With close", { closeButton: true, duration: 30000 })))
        .children("With close"),
      Button(h, { variant: "outline" })
        .on("click", run(() => toast.dismiss()))
        .children("Dismiss all")
    ),
    h.p.class("text-sm text-muted-foreground").children("Toasts appear in the corner."),
    Toaster(h, {
      icons: {
        info: (h) => h.span.class("text-sm").children("i"),
        warning: null,
        loading: (h) => h.span.class("text-xs").children("..."),
        close: (h) => h.span.class("text-xs").children("x")
      }
    })
  ))
