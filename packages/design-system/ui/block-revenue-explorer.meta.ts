import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockRevenueExplorerMeta = {
  component: 'BlockRevenueExplorer',
  whenNotToUse: [
    {
      when: 'One month of revenue moves, read account by account.',
      why: 'The explorer shows flows over many months; a single month reads better as a waterfall.',
      instead: 'BlockMrrWaterfall for one period from its start to its end.',
    },
  ],
  aliases: ['mrr flows', 'revenue over time', 'new upgrades churn', 'recurring revenue'],
  example:
    "BlockRevenueExplorer(h, { key: 'revenue-explorer', title: 'Recurring revenue', startingMrr: revenueStartingMrr, months: revenueMonths, currency: 'USD', empty: { title: 'No revenue yet' } })",
} satisfies ComponentMeta;
