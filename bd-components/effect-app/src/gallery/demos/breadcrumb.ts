import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@/components/ui/breadcrumb"
import { stateless } from "../demo.ts"

export default stateless("BreadcrumbDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    Breadcrumb(h).children(
      BreadcrumbList(h).children(
        BreadcrumbItem(h).children(BreadcrumbLink(h).attr("href", "#home").children("Home")),
        BreadcrumbSeparator(h),
        BreadcrumbItem(h).children(BreadcrumbLink(h).attr("href", "#components").children("Components")),
        BreadcrumbSeparator(h),
        BreadcrumbItem(h).children(BreadcrumbPage(h).children("Breadcrumb"))
      )
    ),
    Breadcrumb(h).children(
      BreadcrumbList(h).children(
        BreadcrumbItem(h).children(BreadcrumbLink(h).attr("href", "#docs").children("Docs")),
        BreadcrumbSeparator(h, { children: "/" }),
        BreadcrumbItem(h).children(BreadcrumbEllipsis(h)),
        BreadcrumbSeparator(h, { children: "/" }),
        BreadcrumbItem(h).children(BreadcrumbPage(h).children("Install"))
      )
    )
  )
)
