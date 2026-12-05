import { CartDrawer } from "@/components/blocks/cart-drawer"
import { stateless } from "../demo.ts"

export default stateless("BlockCartDrawerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(CartDrawer(h, { key: "cart-drawer" } as any))
)
