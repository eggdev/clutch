import { ProfilePage } from "@/components/blocks/profile-page"
import { stateless } from "../demo.ts"

export default stateless("BlockProfilePageDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ProfilePage(h, { key: "profile-page" } as any))
)
