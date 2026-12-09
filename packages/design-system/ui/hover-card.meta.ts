import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const hoverCardMeta = {
  component: 'HoverCard',
  whenNotToUse: [],
  aliases: ['preview card', 'link preview'],
  example:
    "HoverCard(h, { key: 'profile', view: (c) => h.div.children(c.trigger(h.a.attr('href', '/u/nextjs')).children('@nextjs'), c.content()?.children(profileCard)) })",
} satisfies ComponentMeta;
