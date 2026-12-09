import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const commandSearchMeta = {
  component: 'CommandSearch',
  whenNotToUse: [],
  aliases: ['search palette'],
  example:
    "CommandSearch(h, { key: 'suppliers', label: 'Search suppliers', suggestions: model.suppliers, onSelect: (name) => Message.OpenedSupplier({ name }) })",
} satisfies ComponentMeta;
