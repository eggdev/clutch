import { ImageGeneration } from "@/components/ui/image-generation"
import { stateless } from "../demo.ts"

export default stateless("ImageGenerationDemo", (h) =>
  h.div.class("w-[320px]").children(ImageGeneration(h))
)
