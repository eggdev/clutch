import type { CardOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';

export function Card<M>(h: Html.H<M>, options?: CardOptions) {
  return h.section.class(
    'flex flex-col gap-3 rounded-surface border border-line p-4',
    options?.raised ? 'bg-surface-raised shadow-raised' : 'bg-surface',
  );
}
