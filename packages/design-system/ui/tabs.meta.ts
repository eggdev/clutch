import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tabsMeta = {
  component: 'Tabs',
  whenNotToUse: [],
  aliases: ['tab bar', 'segmented views'],
  example:
    "Tabs(h, { key: 'settings', value: model.tab, tabs: [{ value: 'account', label: 'Account' }, { value: 'billing', label: 'Billing' }], onSelect: (value) => Message.ChoseTab({ value }) })",
} satisfies ComponentMeta;
