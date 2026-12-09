import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const datePickerMeta = {
  component: 'DatePicker',
  whenNotToUse: [],
  aliases: ['date field', 'date input'],
  example:
    "DatePicker(h, { key: 'main', today, value: date, onChange: (value) => Message.PickedDate({ date: value }) })",
} satisfies ComponentMeta;
