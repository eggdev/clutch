import { Skeleton } from "@/components/ui/skeleton"
import { stateless } from "../demo.ts"

export default stateless("SkeletonDemo", (h) =>
  h.div.class("flex w-[320px] items-center gap-4").children(
    Skeleton(h, { className: "h-12 w-12 rounded-full" }).key("avatar"),
    h.div.class("flex flex-col gap-2").children(
      Skeleton(h, { className: "h-4 w-[250px]" }).key("line-1"),
      Skeleton(h, { className: "h-4 w-[200px]" }).key("line-2")
    )
  )
)
