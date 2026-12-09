import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const colorSwatchMeta = {
  component: 'ColorSwatch',
  whenNotToUse: [],
  aliases: ['color chip', 'palette swatch'],
  example: "ColorSwatch(h, { color: 'var(--accent)', label: 'Accent', size: 'sm' })",
} satisfies ComponentMeta;
