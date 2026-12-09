import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const searchInputMeta = {
  component: 'SearchInput',
  whenNotToUse: [],
  aliases: ['search box', 'filter input'],
  example:
    "Field(h, { label: 'Search notes', children: SearchInput(h, { value: model.query, onInput: (value) => Message.Searched({ value }), onClear: () => Message.Cleared() }) })",
} satisfies ComponentMeta;
