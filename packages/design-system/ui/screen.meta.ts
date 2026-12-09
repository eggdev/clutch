import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const screenMeta = {
  component: 'Screen',
  whenNotToUse: [],
  aliases: ['page', 'main'],
  example:
    "Screen(h).children(EmptyState(h, { title: 'Page not found', description: 'The link may be outdated or the route does not exist.' }))",
} satisfies ComponentMeta;
