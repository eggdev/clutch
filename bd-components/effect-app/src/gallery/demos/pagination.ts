import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
} from "@/components/ui/pagination"

const PaginationDemoMessage = UiSchema.TaggedEnum({
  WentTo: { page: Schema.Number }
})

const pages = [1, 2, 3, 4, 5]

export default Html.component({
  name: "PaginationDemo",
  model: Schema.Struct({ page: Schema.Number }),
  message: PaginationDemoMessage
}).make({
  init: () => ({ page: 2 }),
  update: {
    WentTo: ($, { page }) => $.evolve({ page: Math.min(5, Math.max(1, page)) })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-6").children(
      Pagination(h).children(
        PaginationContent(h).children(
          PaginationItem(h).key("previous").children(
            PaginationPrevious(h)
              .attr("href", "#")
              .on("click", PaginationDemoMessage.WentTo({ page: model.page - 1 }), { preventDefault: true })
          ),
          pages.slice(0, 3).map((page) =>
            PaginationItem(h).key(`page-${page}`).children(
              PaginationLink(h, { isActive: page === model.page })
                .attr("href", "#")
                .on("click", PaginationDemoMessage.WentTo({ page }), { preventDefault: true })
                .children(`${page}`)
            )
          ),
          PaginationItem(h).key("ellipsis").children(PaginationEllipsis(h)),
          PaginationItem(h).key("page-5").children(
            PaginationLink(h, { isActive: model.page === 5 })
              .attr("href", "#")
              .on("click", PaginationDemoMessage.WentTo({ page: 5 }), { preventDefault: true })
              .children("5")
          ),
          PaginationItem(h).key("next").children(
            PaginationNext(h)
              .attr("href", "#")
              .on("click", PaginationDemoMessage.WentTo({ page: model.page + 1 }), { preventDefault: true })
          )
        )
      ),
      h.p.class("text-center text-sm text-muted-foreground").children(`Page ${model.page} of 5`)
    )
})
