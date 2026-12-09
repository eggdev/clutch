import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const searchInputMeta = {
  component: 'SearchInput',
  whenNotToUse: [],
  aliases: ['search box', 'filter input'],
  example:
    "SearchInput(h, { value: model.query, attrs: { 'aria-label': 'Search notes' }, onInput: (value) => Message.Searched({ value }), onClear: () => Message.Cleared() })",
} satisfies ComponentMeta;
