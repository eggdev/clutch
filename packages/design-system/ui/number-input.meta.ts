import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const numberInputMeta = {
  component: 'NumberInput',
  whenNotToUse: [],
  aliases: ['stepper', 'quantity input'],
  example:
    "Field(h, { label: 'Quantity', children: NumberInput(h, { value: model.quantity, min: 1, max: 9, onChange: (value) => Message.SetQuantity({ value }) }) })",
} satisfies ComponentMeta;
