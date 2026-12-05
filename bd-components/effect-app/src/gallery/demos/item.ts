import { Item, ItemList } from "@/components/ui/item"
import { ChevronRight, Icon, Image, Pencil, Search, Upload } from "@/lib/icons"
import { stateless } from "../demo.ts"

export default stateless("ItemDemo", (h) =>
  h.div.class("flex w-[420px] flex-col gap-6").children(
    ItemList(h, { divided: true }).children(
      Item(h, {
        title: "Profile",
        subtitle: "Name, photo and contact details",
        leading: Icon(h, Pencil),
        trailing: Icon(h, ChevronRight)
      }),
      Item(h, {
        title: "Files",
        subtitle: "Uploads and exports",
        leading: Icon(h, Upload),
        trailing: Icon(h, ChevronRight)
      }),
      Item(h, { title: "Search history", leading: Icon(h, Search) }),
      Item(h, {
        title: "Gallery",
        subtitle: "Recent images",
        leading: Icon(h, Image),
        trailing: Icon(h, ChevronRight),
        disabled: true
      })
    ),
    ItemList(h).children(
      Item(h, {
        title: "Docs",
        subtitle: "Read the guide",
        element: h.a.attr("href", "#docs"),
        trailing: Icon(h, ChevronRight),
        content: h.span.attr("class", "text-xs text-muted-foreground").children("Opened in this tab")
      }),
      Item(h, { title: "Not interactive", interactive: false, subtitle: "No hover state" })
    )
  )
)
