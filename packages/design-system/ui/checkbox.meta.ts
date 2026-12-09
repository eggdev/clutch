import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const checkboxMeta = {
  component: 'Checkbox',
  whenNotToUse: [],
  aliases: ['tick box', 'check'],
  example:
    "Checkbox(h, { key: 'agree', label: 'Accept terms', checked: model.agreed, onToggle: (checked) => Message.ToggleAgreed({ checked }) })",
} satisfies ComponentMeta;
