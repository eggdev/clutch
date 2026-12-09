import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputCopyMeta = {
  component: 'InputCopy',
  whenNotToUse: [],
  aliases: ['copy field', 'secret field'],
  example: "InputCopy(h, { label: 'API key', value: model.apiKey, onCopy: Message.CopiedKey() })",
} satisfies ComponentMeta;
