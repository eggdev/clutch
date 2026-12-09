import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const alertDialogMeta = {
  component: 'AlertDialog',
  whenNotToUse: [],
  aliases: ['confirm', 'destructive confirmation'],
  example:
    "AlertDialog(h, { key: 'discard', view: (d) => h.div.children(d.trigger().children('Discard draft'), d.content()?.children(AlertDialogHeader(h).children(d.title().children('Discard this draft?'), d.description().children(discard)), AlertDialogFooter(h).children(d.cancel().children('Keep editing'), d.action().children('Discard draft')))) })",
} satisfies ComponentMeta;
