import { ProductListing } from "@/components/blocks/product-listing"
import { stateless } from "../demo.ts"

export default stateless("BlockProductListingDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ProductListing(h, { key: "product-listing" } as any))
)
