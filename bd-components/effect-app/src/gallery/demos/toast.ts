import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/toaster"
import { useToast } from "@/components/ui/use-toast"
import { stateless } from "../demo.ts"

export default stateless("ToastDemo", (h) => {
  const { toast, dismiss } = useToast()
  const show = (props: Parameters<typeof toast>[0]) => () => {
    toast(props)
    return undefined
  }
  return h.div.class("flex flex-col gap-6").children(
    h.div.class("flex flex-wrap gap-2").children(
      Button(h, { variant: "outline" })
        .on("click", show({ title: "Scheduled: Catch up", description: "Friday, February 10, 2023 at 5:57 PM" }))
        .children("Show toast"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          show({
            variant: "destructive",
            title: "Uh oh! Something went wrong.",
            description: "There was a problem with your request."
          })
        )
        .children("Destructive"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          show({
            title: "Undo available",
            description: "Your changes were saved.",
            action: { altText: "Undo the change", label: "Undo" }
          })
        )
        .children("With action"),
      Button(h, { variant: "outline" }).on("click", show({ title: "Title only" })).children("Title only"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          show({
            title: (h) => h.span.class("flex items-center gap-2").children(h.el("strong").children("Build"), " finished"),
            description: (h) =>
              h.p.class("font-mono text-xs").children("Deployed ", h.el("code").attr("class", "rounded bg-muted px-1").children("v2.4.1"), " to production")
          })
        )
        .children("Rich content"),
      Button(h, { variant: "outline" })
        .on(
          "click",
          show({
            title: "File shared",
            description: "Anyone with the link can view it.",
            action: (_h, t) =>
              t.action({ altText: "Open the file", className: "bg-primary text-primary-foreground hover:bg-primary/90" })
                .children("Open")
          })
        )
        .children("Action view"),
      Button(h, { variant: "outline" })
        .on("click", show({ title: "Background toast", description: "Announced politely.", type: "background", duration: 30000 }))
        .children("Background"),
      Button(h, { variant: "outline" })
        .on("click", () => {
          dismiss()
          return undefined
        })
        .children("Dismiss")
    ),
    h.p.class("text-sm text-muted-foreground").children("Toasts appear in the corner."),
    Toaster(h)
  )
})
