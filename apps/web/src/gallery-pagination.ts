import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@repo/design-system/ui/web/pagination';
import type { Html } from 'effect/ui/html';

const pageHref = (value: number) => `?page=${value}`;

export function galleryPagination<M>(h: Html.H<M>) {
  const page = 2;
  return {
    pagination: () =>
      h.div.class('flex flex-col gap-4').children(
        Pagination(h).children(
          PaginationContent(h).children(
            PaginationItem(h).children(PaginationPrevious(h, { href: pageHref(page - 1) })),
            ...[1, 2, 3].map((value) =>
              PaginationItem(h).children(
                PaginationLink(h, {
                  href: pageHref(value),
                  label: String(value),
                  isActive: value === page,
                }).children(String(value)),
              ),
            ),
            PaginationItem(h).children(PaginationEllipsis(h)),
            PaginationItem(h).children(
              PaginationLink(h, { href: pageHref(5), label: '5' }).children('5'),
            ),
            PaginationItem(h).children(PaginationNext(h, { href: pageHref(page + 1) })),
          ),
        ),
        h.p.class('text-center text-sm text-muted-foreground').children(`Page ${page} of 5`),
      ),
  };
}
