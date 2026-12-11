import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tabsMeta = {
  component: 'tabs',
  whenNotToUse: [],
  aliases: ['tab bar', 'segmented views'],
  example:
    "tabs(h, { key: 'settings', value: model.tab, tabs: [{ value: 'account', label: 'Account' }, { value: 'billing', label: 'Billing' }], onSelect: (value) => Message.ChoseTab({ value }) })",
} satisfies ComponentMeta;
