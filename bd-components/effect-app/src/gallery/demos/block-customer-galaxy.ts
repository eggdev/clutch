import { CustomerGalaxy } from "@/components/blocks/customer-galaxy"
import { stateless } from "../demo.ts"

export default stateless("BlockCustomerGalaxyDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(CustomerGalaxy(h, { key: "customer-galaxy" } as any))
)
