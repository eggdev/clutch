import { Spinner } from "@/components/ui/spinner"
import { stateless } from "../demo.ts"

export default stateless("SpinnerDemo", (h) =>
  h.div.class("flex items-center gap-6").children(
    Spinner(h, { size: "sm" }).key("sm"),
    Spinner(h, { size: "md" }).key("md"),
    Spinner(h, { size: "lg" }).key("lg"),
    Spinner(h, { size: "xl" }).key("xl")
  )
)
