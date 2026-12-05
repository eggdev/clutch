import { AspectRatio } from "@/components/ui/aspect-ratio"
import { stateless } from "../demo.ts"

export default stateless("AspectRatioDemo", (h) =>
  h.div.class("flex w-[480px] items-start gap-6").children(
    h.div.class("w-[280px]").key("wide").children(
      AspectRatio(h, { ratio: 16 / 9 }).attr("class", "flex items-center justify-center rounded-md bg-secondary text-sm text-muted-foreground").children("16:9")
    ),
    h.div.class("w-[140px]").key("square").children(
      AspectRatio(h, { ratio: 1 }).attr("class", "flex items-center justify-center rounded-md bg-secondary text-sm text-muted-foreground").children("1:1")
    )
  )
)
