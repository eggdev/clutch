import {
  PaginationDemoMessage,
  pageHref,
  paginationGallerySpec,
  paginationGalleryState,
} from '@repo/application/ui/gallery-pagination';
import { pagination } from '@repo/design-system/ui/styles/pagination';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@repo/design-system/ui/web/pagination';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({ demo: { display: 'flex', flexDirection: 'column', gap: 24 } });
const go = (value: number) => PaginationDemoMessage.WentTo({ page: value });
const Demo = Html.component(paginationGallerySpec).make({
  ...paginationGalleryState,
  view: (h, { page }) =>
    h.div.class(stylex.props(layout.demo).className).children(
      Pagination(h).children(
        PaginationContent(h).children(
          PaginationItem(h)
            .key('previous')
            .children(PaginationPrevious(h, { href: pageHref(page - 1), onPress: go(page - 1) })),
          ...[1, 2, 3].map((value) =>
            PaginationItem(h)
              .key(`page-${value}`)
              .children(
                PaginationLink(h, {
                  href: pageHref(value),
                  label: String(value),
                  isActive: value === page,
                  onPress: go(value),
                }).children(String(value)),
              ),
          ),
          PaginationItem(h).key('ellipsis').children(PaginationEllipsis(h)),
          PaginationItem(h)
            .key('page-5')
            .children(
              PaginationLink(h, {
                href: pageHref(5),
                label: '5',
                isActive: page === 5,
                onPress: go(5),
              }).children('5'),
            ),
          PaginationItem(h)
            .key('next')
            .children(PaginationNext(h, { href: pageHref(page + 1), onPress: go(page + 1) })),
        ),
      ),
      h.p.class(stylex.props(pagination.summary).className).children(`Page ${page} of 5`),
      Pagination(h, { key: 'whole', count: 5, page, onPageChange: go }),
      Pagination(h, {
        key: 'results',
        count: 24,
        defaultPage: 12,
        labels: { nav: 'Results pages' },
      }),
    ),
});
export function galleryPagination<M>(h: Html.H<M>) {
  return { pagination: () => Demo(h, { key: 'gallery-pagination' }) };
}
