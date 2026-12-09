import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const numberInputMeta = {
  component: 'NumberInput',
  whenNotToUse: [],
  aliases: ['stepper', 'quantity input'],
  example:
    "NumberInput(h, { value: model.quantity, min: 1, max: 9, attrs: { 'aria-label': 'Quantity' }, onChange: (value) => Message.SetQuantity({ value }) })",
} satisfies ComponentMeta;
