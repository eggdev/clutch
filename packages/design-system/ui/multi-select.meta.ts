import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const multiSelectMeta = {
  component: 'MultiSelect',
  whenNotToUse: [],
  aliases: ['tag select', 'multiple select'],
  example:
    "Field(h, { label: 'Flavors', children: MultiSelect(h, { key: 'flavors', options, value: model.flavors, placeholder: 'Pick flavors', onChange: (value) => Message.SetFlavors({ value }) }) })",
} satisfies ComponentMeta;
