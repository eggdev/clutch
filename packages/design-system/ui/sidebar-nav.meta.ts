import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sidebarNavMeta = {
  component: 'SidebarNav',
  whenNotToUse: [],
  aliases: ['side navigation', 'app navigation'],
  example:
    "SidebarNav(h, { workspace: { name: 'Creamery Ops', detail: 'Production workspace' }, sections, active: model.active, onNavigate: (key) => Message.Went({ key }), action: { label: 'New task', onPress: Message.AddedTask() } })",
} satisfies ComponentMeta;
