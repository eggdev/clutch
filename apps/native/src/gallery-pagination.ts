import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@repo/design-system/ui/native/pagination';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const pageHref = (value: number) => `?page=${value}`;

export function galleryPagination<M>(h: ThemedH<M>) {
  const page = 2;
  return {
    pagination: () =>
      h.view.style({ flexDirection: 'column', gap: 16 }).children(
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
        h.text
          .style({ textAlign: 'center', fontSize: 14, color: h.reads.theme.fgMuted })
          .children(`Page ${page} of 5`),
      ),
  };
}
