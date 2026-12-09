import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const ixSliderDetentsMeta = {
  component: 'SliderDetents',
  whenNotToUse: [],
  aliases: ['snapping slider'],
  example:
    "SliderDetents(h, { key: 'volume', label: 'Volume', value: model.volume, detents: [0, 50, 100], onValueChange: (value) => Message.SetVolume({ value }) })",
} satisfies ComponentMeta;
