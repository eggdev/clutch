import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const collapsibleMeta = {
  component: 'Collapsible',
  whenNotToUse: [],
  aliases: ['disclosure', 'expander', 'show more'],
  example:
    "Collapsible(h, { key: 'repos', defaultOpen: false, view: (c) => c.root().children(h.div.children(Heading(h, 4).children('@peduarte starred 3 repositories'), c.trigger().attr('aria-label', 'Toggle')), c.content().children(repos.map(repo))) })",
} satisfies ComponentMeta;
