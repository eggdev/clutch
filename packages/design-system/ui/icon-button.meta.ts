import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const iconButtonMeta = {
  component: 'IconButton',
  whenNotToUse: [],
  aliases: ['icon-only button', 'toolbar button'],
  example:
    "IconButton(h, { variant: 'outline', corners: 'circle', label: 'Add', onPress: Message.Added() }).children(Icon(h, { icon: Plus, size: 16 }))",
} satisfies ComponentMeta;
