import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

/**
 * A skeleton takes the shape of the content it stands for, so the caller sets
 * its height as well as its width. docs/design/feedback.md holds the rule.
 */
export const skeletonMeta = {
  component: 'Skeleton',
  whenNotToUse: [
    {
      when: 'A wait inside a button',
      why: 'The button shows its own spinner and keeps its label.',
      instead: 'Button',
    },
  ],
  example: "Skeleton(h, { className: 'h-9 w-full' })",
  allowedClasses: ['h-*', 'size-*'],
} satisfies ComponentMeta;
