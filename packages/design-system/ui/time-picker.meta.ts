import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const timePickerMeta = {
  component: 'TimePicker',
  whenNotToUse: [],
  aliases: ['time field', 'time input'],
  example: "TimePicker(h, { key: 'default', onChange: (value) => Message.Changed({ value }) })",
} satisfies ComponentMeta;
