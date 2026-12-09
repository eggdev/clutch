import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const checkboxGroupMeta = {
  component: 'CheckboxGroup',
  whenNotToUse: [],
  aliases: ['check list', 'multiple choice'],
  example:
    "CheckboxGroup(h, { key: 'channels', label: 'Notify me by', value: model.channels, options: channels, onValueChange: (value) => Message.SetChannels({ value }) })",
} satisfies ComponentMeta;
