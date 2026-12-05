import { FileDiff } from "@/components/ui/file-diff"
import { stateless } from "../demo.ts"

export default stateless("FileDiffDemo", (h) =>
  h.div.class("w-[520px]").children(FileDiff(h))
)
