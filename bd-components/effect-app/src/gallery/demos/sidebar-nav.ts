import { SidebarNav } from "@/components/ui/sidebar-nav"
import { stateless } from "../demo.ts"

export default stateless("SidebarNavDemo", (h) => h.div.class("w-60").children(SidebarNav(h)))
