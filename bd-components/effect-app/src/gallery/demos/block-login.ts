import { stateless } from "../demo.ts"
import { Login } from "@/components/blocks/login"

export default stateless("BlockLoginDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(Login(h, { key: "login" } as any))
)
