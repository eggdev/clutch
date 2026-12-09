import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputMeta = {
  component: 'Input',
  whenNotToUse: [],
  aliases: ['text input', 'text box'],
  replaces: ['input'],
  example: "Field(h, { label: 'Name', children: Input(h, { disabled: model.busy }) })",
} satisfies ComponentMeta;
