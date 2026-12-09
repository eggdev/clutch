import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const textAreaMeta = {
  component: 'TextArea',
  whenNotToUse: [],
  aliases: ['textarea', 'multi-line input', 'comment box', 'reply box'],
  replaces: ['textarea'],
  example:
    "TextArea(h, { label: 'Reply', description: 'The customer gets this reply by email.', value: model.reply, maxLength: 280, error: model.error ?? undefined, required: true, onUpdate: (value) => Message.Edited({ value }), onSubmit: Message.Sent() })",
} satisfies ComponentMeta;
