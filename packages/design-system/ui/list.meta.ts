import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const listMeta = {
  component: 'List',
  whenNotToUse: [
    {
      when: 'Navigation drawn as list rows with a per-row "Open" button',
      why: 'a row of Open buttons reads as a demo, not a product, and loses the navigation shell (DESIGN.md, Start inside the workspace shell)',
      instead: 'SidebarItem, or MobileTabBar on a phone',
    },
  ],
  aliases: ['stack of rows'],
  example:
    "List(h).children(ListItem(h).children(Text(h).children(model.signedInEmail)), ListItem(h).children(Button(h, { label: 'Sign out', variant: 'secondary', onPress: AuthMessage.SignedOut() })))",
} satisfies ComponentMeta;
