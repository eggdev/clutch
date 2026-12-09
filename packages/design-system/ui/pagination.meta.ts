import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const paginationMeta = {
  component: 'Pagination',
  whenNotToUse: [],
  aliases: ['pager', 'page numbers'],
  example:
    "Pagination(h, { key: 'results', count: model.pageCount, page: model.page, onPageChange: (page) => Message.WentTo({ page }) })",
} satisfies ComponentMeta;
