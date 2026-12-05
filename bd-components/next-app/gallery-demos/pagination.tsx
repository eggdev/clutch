"use client"
import * as React from "react"

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"

const pages = [1, 2, 3, 4, 5]

export default function Demo() {
  const [page, setPage] = React.useState(2)
  const go = (next: number) => setPage(Math.min(5, Math.max(1, next)))
  return (
    <div className="flex flex-col gap-6">
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#" onClick={(e) => { e.preventDefault(); go(page - 1) }} />
          </PaginationItem>
          {pages.slice(0, 3).map((p) => (
            <PaginationItem key={p}>
              <PaginationLink href="#" isActive={p === page} onClick={(e) => { e.preventDefault(); go(p) }}>
                {`${p}`}
              </PaginationLink>
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#" isActive={page === 5} onClick={(e) => { e.preventDefault(); go(5) }}>
              5
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#" onClick={(e) => { e.preventDefault(); go(page + 1) }} />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
      <p className="text-center text-sm text-muted-foreground">{`Page ${page} of 5`}</p>
    </div>
  )
}
