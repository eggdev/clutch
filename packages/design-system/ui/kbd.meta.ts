import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const kbdMeta = {
  component: 'Kbd',
  whenNotToUse: [],
  aliases: ['keyboard key', 'shortcut hint'],
  example: "Kbd(h).children('Shift')",
} satisfies ComponentMeta;
