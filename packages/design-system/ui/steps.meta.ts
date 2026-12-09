import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const stepsMeta = {
  component: 'Steps',
  whenNotToUse: [],
  aliases: ['stepper', 'progress steps'],
  example: 'Steps(h, { steps, currentStep: 1 })',
} satisfies ComponentMeta;
