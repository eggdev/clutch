import { ProductDetail } from "@/components/blocks/product-detail"
import { stateless } from "../demo.ts"

export default stateless("BlockProductDetailDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ProductDetail(h, { key: "product-detail" } as any))
)
