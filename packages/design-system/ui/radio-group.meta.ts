import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const radioGroupMeta = {
  component: 'RadioGroup',
  whenNotToUse: [],
  aliases: ['radio buttons', 'single choice'],
  example:
    "RadioGroup(h, { key: 'payment', defaultValue: 'card', variant: 'card', attrs: { 'aria-label': 'Payment method' }, view: (g) => g.root().children(g.item('card', { label: 'Credit Card', description: 'Visa, Mastercard' }), g.item('paypal', { label: 'PayPal' })) })",
} satisfies ComponentMeta;
