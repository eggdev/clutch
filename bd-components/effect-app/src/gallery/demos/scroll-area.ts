import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { stateless } from "../demo.ts"

const tags = Array.from({ length: 50 }, (_, i) => `v1.2.0-beta.${50 - i}`)
const artists = ["Ornella Binni", "Tom Byrom", "Vladimir Malyavko", "Aaron Burden", "Kari Shea", "Sebastian Pichler"]

export default stateless("ScrollAreaDemo", (h) =>
  h.div.class("flex flex-wrap items-start gap-12").children(
    ScrollArea(h, { className: "h-72 w-48 rounded-md border" }).children(
      h.div.class("p-4").children(
        h.h4.class("mb-4 text-sm leading-none font-medium").children("Tags"),
        tags.flatMap((tag) => [h.div.class("text-sm").children(tag), Separator(h, { className: "my-2" })])
      )
    ),
    ScrollArea(h, { orientation: "horizontal", className: "w-96 rounded-md border whitespace-nowrap" }).children(
      h.div.class("flex w-max space-x-4 p-4").children(
        artists.map((artist) =>
          h.figure.class("shrink-0").children(
            h.div.class("h-24 w-36 overflow-hidden rounded-md bg-muted"),
            h.figcaption.class("pt-2 text-xs text-muted-foreground").children(
              "Photo by ",
              h.span.class("font-semibold text-foreground").children(artist)
            )
          )
        )
      )
    ),
    ScrollArea(h, { orientation: "both", className: "h-48 w-72 rounded-md border" }).children(
      h.div.class("grid w-[640px] grid-cols-4 gap-2 p-4 text-sm").children(
        Array.from({ length: 40 }, (_, i) => h.div.class("rounded-md bg-muted px-2 py-3").children(`Cell ${i + 1}`))
      )
    )
  )
)
