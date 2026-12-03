import type { Html } from 'effect/ui/html';

export const Heading = <M>(h: Html.H<M>, level: 1 | 2 = 1) =>
  level === 1
    ? h.h1.class('font-sans text-heading font-semibold tracking-tight text-fg')
    : h.h2.class('font-sans text-title font-semibold tracking-tight text-fg');
