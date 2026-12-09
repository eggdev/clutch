import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const rollingNumberMeta = {
  component: 'RollingNumber',
  whenNotToUse: [],
  aliases: ['ticker', 'odometer', 'animated number'],
  example: 'RollingNumber(h, { value: model.total })',
} satisfies ComponentMeta;
