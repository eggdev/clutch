import * as Native from '@effect/ui-native/Native';
import {
  PaginationDemoMessage,
  pageHref,
  paginationGallerySpec,
  paginationGalleryState,
} from '@repo/application/ui/gallery-pagination';
import {
  pagination as uiPagination,
  paginationContent,
  paginationEllipsis,
  paginationItem,
  paginationLink,
  paginationNext,
  paginationPrevious,
} from '@repo/design-system/ui/native/pagination';
import { pagination } from '@repo/design-system/ui/native/styles/pagination';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const go = (value: number) => PaginationDemoMessage.WentTo({ page: value });
const Demo = Native.component({ ...paginationGallerySpec, reads: nativeThemeReads }).make({
  ...paginationGalleryState,
  view: (h, { page }) =>
    h.view.style({ flexDirection: 'column', gap: 24 }).children(
      uiPagination(h).children(
        paginationContent(h).children(
          paginationItem(h)
            .key('previous')
            .children(paginationPrevious(h, { href: pageHref(page - 1), onPress: go(page - 1) })),
          ...[1, 2, 3].map((value) =>
            paginationItem(h)
              .key(`page-${value}`)
              .children(
                paginationLink(h, {
                  href: pageHref(value),
                  label: String(value),
                  isActive: value === page,
                  onPress: go(value),
                }).children(String(value)),
              ),
          ),
          paginationItem(h).key('ellipsis').children(paginationEllipsis(h)),
          paginationItem(h)
            .key('page-5')
            .children(
              paginationLink(h, {
                href: pageHref(5),
                label: '5',
                isActive: page === 5,
                onPress: go(5),
              }).children('5'),
            ),
          paginationItem(h)
            .key('next')
            .children(paginationNext(h, { href: pageHref(page + 1), onPress: go(page + 1) })),
        ),
      ),
      h.text.style(pagination(h.reads.theme).summary.text).children(`Page ${page} of 5`),
      uiPagination(h, { key: 'whole', count: 5, page, onPageChange: go }),
      uiPagination(h, {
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
