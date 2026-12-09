import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tagInputMeta = {
  component: 'TagInput',
  whenNotToUse: [],
  aliases: ['chips input', 'token input'],
  example:
    "Field(h, { label: 'Labels', children: TagInput(h, { key: 'labels', value: model.labels, placeholder: 'Add a label', maxTags: 5, onChange: (tags) => Message.SetLabels({ tags }) }) })",
} satisfies ComponentMeta;
