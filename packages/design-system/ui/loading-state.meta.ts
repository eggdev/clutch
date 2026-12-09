import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const loadingStateMeta = {
  component: 'LoadingState',
  whenNotToUse: [],
  aliases: ['busy indicator', 'thinking label'],
  example: "LoadingState(h, { key: 'sync', label: 'Syncing your notes' })",
} satisfies ComponentMeta;
