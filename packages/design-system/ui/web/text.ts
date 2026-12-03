import type { Html } from 'effect/ui/html';

export const Text = <M>(h: Html.H<M>) => h.p.class('font-sans text-body text-fg');
