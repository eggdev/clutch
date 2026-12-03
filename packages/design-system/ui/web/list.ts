import type { Html } from 'effect/ui/html';

export const List = <M>(h: Html.H<M>) =>
  h.ul.class('overflow-hidden rounded-surface border border-line bg-surface shadow-raised');
export const ListItem = <M>(h: Html.H<M>) =>
  h.li.class('flex min-h-row items-center gap-3 border-t border-line px-4 first:border-t-0');
export const ListHeader = <M>(h: Html.H<M>) =>
  h.div.class('flex min-h-control items-center justify-between gap-2 px-4');
export const ListNote = <M>(h: Html.H<M>) => h.p.class('px-4 font-sans text-label text-fg-muted');
