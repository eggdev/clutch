import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sidebarMeta = {
  component: 'Sidebar',
  whenNotToUse: [],
  aliases: ['app shell', 'side navigation'],
  example:
    "Sidebar(h, { collapsed: false, framed: true }).children(SidebarHeader(h).children(SidebarTitle(h).children('Acme')), SidebarContent(h).children(SidebarGroup(h).children(SidebarItem(h, { key: 'inbox', icon: Inbox, label: 'Inbox', active: true, onPress: Message.Went({ to: 'inbox' }) }))))",
} satisfies ComponentMeta;
