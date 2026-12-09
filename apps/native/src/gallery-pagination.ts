import * as Native from '@effect/ui-native/Native';
import {
  PaginationDemoMessage,
  pageHref,
  paginationGallerySpec,
  paginationGalleryState,
} from '@repo/application/ui/gallery-pagination';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@repo/design-system/ui/native/pagination';
import { pagination } from '@repo/design-system/ui/native/styles/pagination';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const go = (value: number) => PaginationDemoMessage.WentTo({ page: value });
const Demo = Native.component({ ...paginationGallerySpec, reads: nativeThemeReads }).make({
  ...paginationGalleryState,
  view: (h, { page }) =>
    h.view.style({ flexDirection: 'column', gap: 24 }).children(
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
      h.text.style(pagination(h.reads.theme).summary.text).children(`Page ${page} of 5`),
      Pagination(h, { key: 'whole', count: 5, page, onPageChange: go }),
      Pagination(h, {
        key: 'results',
        count: 24,
        defaultPage: 12,
        labels: { nav: 'Results pages' },
      }),
    ),
});
export function galleryPagination<M>(h: ThemedH<M>) {
  return { pagination: () => Demo(h, { key: 'gallery-pagination' }) };
}
