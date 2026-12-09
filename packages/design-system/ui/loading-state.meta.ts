import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const loadingStateMeta = {
  component: 'LoadingState',
  whenNotToUse: [],
  aliases: ['busy indicator', 'thinking label'],
  example: "LoadingState(h, { key: 'save', label: 'Saving your notes' })",
} satisfies ComponentMeta;
