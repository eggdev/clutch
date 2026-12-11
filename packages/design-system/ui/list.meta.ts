import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const listMeta = {
  component: 'list',
  whenNotToUse: [
    {
      when: 'Navigation drawn as list rows with a per-row "Open" button',
      why: 'a row of Open buttons reads as a demo, not a product, and loses the navigation shell (DESIGN.md, Start inside the workspace shell)',
      instead: 'sidebarItem, or MobileTabBar on a phone',
    },
  ],
  aliases: ['stack of rows'],
  example:
    "list(h).children(listItem(h).children(text(h).children(model.signedInEmail)), listItem(h).children(button(h, { label: 'Sign out', variant: 'secondary', onPress: AuthMessage.SignedOut() })))",
} satisfies ComponentMeta;
