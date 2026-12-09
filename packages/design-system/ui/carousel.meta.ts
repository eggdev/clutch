import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const carouselMeta = {
  component: 'Carousel',
  whenNotToUse: [],
  aliases: ['slideshow', 'image gallery'],
  example:
    "Carousel(h, { key: 'carousel-api', count: letters.length, index: model.current, onSelect: ({ index }) => Message.Selected({ index }), view: (c) => [c.content().children(slides), c.previous(), c.next()] })",
} satisfies ComponentMeta;
