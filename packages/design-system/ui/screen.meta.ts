import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const screenMeta = {
  component: 'Screen',
  whenNotToUse: [],
  aliases: ['page', 'main'],
  example:
    "Screen(h).children(EmptyState(h, { title: 'Page not found', description: 'This link no longer works.', action: Button(h, { label: 'Go to notes', variant: 'primary', element: h.a.attr('href', '/notes') }) }))",
} satisfies ComponentMeta;
