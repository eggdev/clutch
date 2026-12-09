import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const nativeSelectMeta = {
  component: 'NativeSelect',
  whenNotToUse: [],
  aliases: ['system select', 'html select'],
  replaces: ['select'],
  example:
    "Field(h, { label: 'Country', children: NativeSelect(h, { key: 'country', value: model.country, onChange: (value) => Message.SetCountry({ value }), children: countries }) })",
} satisfies ComponentMeta;
