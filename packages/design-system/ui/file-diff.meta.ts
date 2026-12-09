import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const fileDiffMeta = {
  component: 'FileDiff',
  whenNotToUse: [],
  aliases: ['code diff', 'patch view', 'unified diff'],
  example: "FileDiff(h, { file: 'src/auth.ts', rows: fileRows })",
} satisfies ComponentMeta;
