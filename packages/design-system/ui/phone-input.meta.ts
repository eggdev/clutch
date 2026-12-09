import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const phoneInputMeta = {
  component: 'PhoneInput',
  whenNotToUse: [],
  aliases: ['telephone input'],
  example:
    "Field(h, { label: 'Phone', children: PhoneInput(h, { key: 'phone', value: model.phone, onChange: (value) => Message.SetPhone({ value }) }) })",
} satisfies ComponentMeta;
