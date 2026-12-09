import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const resizableMeta = {
  component: 'ResizablePanelGroup',
  whenNotToUse: [],
  aliases: ['split view', 'panes', 'splitter'],
  example:
    "ResizablePanelGroup(h, { key: 'main', direction: 'horizontal', view: (g) => [g.panel({ defaultSize: 50 }).children(label('One')), g.handle({ withHandle: true }), g.panel({ defaultSize: 50 }).children(label('Two'))] })",
} satisfies ComponentMeta;
