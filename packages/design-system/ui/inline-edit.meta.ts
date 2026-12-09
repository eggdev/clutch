import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inlineEditMeta = {
  component: 'InlineEdit',
  whenNotToUse: [],
  aliases: ['editable text', 'click to edit'],
  example:
    "InlineEdit(h, { key: 'title', value: model.title, label: 'Title', onConfirm: (value) => Message.Renamed({ value }) })",
} satisfies ComponentMeta;
