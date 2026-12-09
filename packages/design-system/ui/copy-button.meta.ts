import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const copyButtonMeta = {
  component: 'CopyButton',
  whenNotToUse: [],
  aliases: ['copy to clipboard'],
  example: "CopyButton(h, { key: 'install', value: 'bun add clutch', label: 'Copy command' })",
} satisfies ComponentMeta;
