import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const toggleMeta = {
  component: 'Toggle',
  whenNotToUse: [],
  aliases: ['toggle button', 'pressed button'],
  example:
    "Toggle(h, { key: 'bold', pressed: model.bold, attrs: { 'aria-label': 'Bold' }, onPressedChange: (pressed) => Message.SetBold({ pressed }), children: [Icon(h, { icon: Bold, size: 16 })] })",
} satisfies ComponentMeta;
