import { RolesPermissions } from "@/components/blocks/roles-permissions"
import { stateless } from "../demo.ts"

export default stateless("BlockRolesPermissionsDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(RolesPermissions(h, { key: "roles-permissions" } as any))
)
