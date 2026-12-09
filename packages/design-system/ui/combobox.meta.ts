import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const comboboxMeta = {
  component: 'Combobox',
  whenNotToUse: [],
  aliases: ['autocomplete', 'searchable select', 'typeahead'],
  example:
    "Field(h, { label: 'Framework', children: Combobox(h, { key: 'framework', options: frameworks, placeholder: 'Select framework', searchPlaceholder: 'Search framework', emptyText: 'No framework found.' }) })",
} satisfies ComponentMeta;
