import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputMeta = {
  component: 'Input',
  whenNotToUse: [],
  aliases: ['text input', 'text box'],
  replaces: ['input'],
  example: 'Input(h, { disabled: model.busy })',
} satisfies ComponentMeta;
