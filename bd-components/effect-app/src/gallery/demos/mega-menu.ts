import { MegaMenu } from "@/components/ui/mega-menu"
import { stateless } from "../demo.ts"

const items = [
  {
    id: "products",
    label: "Products",
    columns: [
      { title: "Build", items: ["Components", "Templates", "Themes"] },
      { title: "Ship", items: ["Hosting", "Previews", "Analytics"] },
      { title: "Scale", items: ["Teams", "Roles", "Audit log"] }
    ]
  },
  {
    id: "solutions",
    label: "Solutions",
    columns: [
      { title: "Industry", items: ["Retail", "Finance", "Health"] },
      { title: "Use case", items: ["Dashboards", "Onboarding", "Billing"] },
      { title: "Size", items: ["Startups", "Enterprise"] }
    ]
  },
  {
    id: "resources",
    label: "Resources",
    columns: [
      { title: "Learn", items: ["Docs", "Guides", "Courses"] },
      { title: "Community", items: ["Forum", "Events", "Showcase"] },
      { title: "Company", items: ["About", "Careers", "Contact"] }
    ]
  }
]

export default stateless("MegaMenuDemo", (h) => h.div.class("h-[420px] w-[720px]").children(MegaMenu(h, { items })))
