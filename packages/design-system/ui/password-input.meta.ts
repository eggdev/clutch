import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const passwordInputMeta = {
  component: 'PasswordInput',
  whenNotToUse: [],
  aliases: ['secret input', 'show password'],
  example:
    "Field(h, { label: 'Password', children: PasswordInput(h, { key: 'password', attrs: { autocomplete: 'current-password' } }) })",
} satisfies ComponentMeta;
