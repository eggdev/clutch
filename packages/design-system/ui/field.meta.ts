import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const fieldMeta = {
  component: 'Field',
  whenNotToUse: [],
  aliases: ['form field', 'form row', 'labelled input'],
  example:
    "Field(h, { label: 'Email', description: 'We send the sign-in link here.', error: model.emailError ?? undefined, required: true, children: Input(h).attrs({ type: 'email', autocomplete: 'email' }) })",
} satisfies ComponentMeta;
