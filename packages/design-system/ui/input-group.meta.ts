import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputGroupMeta = {
  component: 'InputGroup',
  whenNotToUse: [],
  aliases: ['input addon', 'prefixed input'],
  example:
    "Field(h, { label: 'Amount', htmlFor: 'amount', children: InputGroup(h, { prefix: '$', children: Input(h).attrs({ id: 'amount', inputmode: 'decimal' }) }) })",
} satisfies ComponentMeta;
