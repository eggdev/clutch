import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const buttonGroupMeta = {
  component: 'ButtonGroup',
  whenNotToUse: [],
  aliases: ['segmented buttons', 'toolbar group'],
  example:
    "ButtonGroup(h, { orientation: 'vertical' }).children(Button(h, { label: 'Archive', variant: 'outline' }), Button(h, { label: 'Report', variant: 'outline' }))",
} satisfies ComponentMeta;
