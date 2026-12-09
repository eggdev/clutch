import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const breadcrumbMeta = {
  component: 'Breadcrumb',
  whenNotToUse: [],
  aliases: ['trail', 'path'],
  example:
    "Breadcrumb(h).children(BreadcrumbList(h).children(BreadcrumbItem(h).children(BreadcrumbLink(h, { href: '/' }).children('Home')), BreadcrumbSeparator(h), BreadcrumbItem(h).children(BreadcrumbPage(h).children('Breadcrumb'))))",
} satisfies ComponentMeta;
