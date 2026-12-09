import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const textFieldMeta = {
  component: 'TextField',
  whenNotToUse: [],
  aliases: ['labelled input', 'text input field'],
  example:
    "TextField(h, { label: 'Name', value: model.name, onUpdate: (value) => AuthMessage.TypedName({ value }) })",
} satisfies ComponentMeta;
