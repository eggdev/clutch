import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const emptyMeta = {
  component: 'Empty',
  whenNotToUse: [
    {
      when: 'Any empty, no-results or failed-load state',
      why: 'Empty is the duplicate that the design system retires; it has no error tone, heading level or live region',
      instead: 'EmptyState',
    },
  ],
  example: "Empty(h, { title: 'Nothing here', description: 'This list has no items.' })",
} satisfies ComponentMeta;
