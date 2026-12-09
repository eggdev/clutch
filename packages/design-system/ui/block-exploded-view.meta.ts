import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockExplodedViewMeta = {
  component: 'BlockExplodedView',
  whenNotToUse: [
    {
      when: 'Showing the figures themselves, for someone to read or act on.',
      why: 'The block explains how a screen is built; its figures are props of an illustration, not a report.',
      instead: 'A KPI drilldown or a metrics dashboard block with the same figures.',
    },
  ],
  aliases: ['exploded diagram', 'layer breakdown', 'screen anatomy', 'scrollytelling'],
  example:
    "BlockExplodedView(h, { key: 'exploded-view', title: 'Inside the takings screen', screen: explodedScreen, currency: 'USD', steps: explodedSteps, layers: explodedLayers, empty: { title: 'Nothing on this screen yet' } })",
} satisfies ComponentMeta;
