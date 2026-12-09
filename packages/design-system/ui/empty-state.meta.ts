import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const emptyStateMeta = {
  component: 'EmptyState',
  whenNotToUse: [],
  aliases: ['empty', 'blank state', 'zero state', 'no results'],
  example:
    "EmptyState(h, { title: 'Start writing', description: 'No notes yet. Type a title above, then press Add.' })",
} satisfies ComponentMeta;
