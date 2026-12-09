import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const filterBuilderMeta = {
  component: 'FilterBuilder',
  whenNotToUse: [],
  aliases: ['filter chips', 'query builder'],
  example:
    "FilterBuilder(h, { key: 'workspace-filter-builder', fields: sampleFilterFields, defaultRules: [{ field: 'priority', operator: 'any_of', values: ['urgent'] }] })",
} satisfies ComponentMeta;
