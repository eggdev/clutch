import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const dialogMeta = {
  component: 'Dialog',
  whenNotToUse: [],
  aliases: ['modal', 'confirm dialog'],
  example:
    "Dialog(h, { key: 'delete-draft', open: model.open === 'delete', size: 'sm', title: 'Delete this draft?', description: 'The draft and its comments go away for everyone on the team.', closeLabel: 'Cancel', confirmLabel: 'Delete draft', destructive: true, initialFocus: 'close', onClose: Message.Closed(), onConfirm: Message.Confirmed() })",
} satisfies ComponentMeta;
