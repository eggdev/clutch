import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const comparisonTableMeta = {
  component: 'ComparisonTable',
  whenNotToUse: [],
  aliases: ['feature matrix', 'plan comparison', 'pricing table'],
  example:
    "ComparisonTable(h, { label: 'Plan features', tiers: ['Personal', 'Enterprise'], features: [{ label: 'Team-wide usage', values: [false, true] }] })",
} satisfies ComponentMeta;
