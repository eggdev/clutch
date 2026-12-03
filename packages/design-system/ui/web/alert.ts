import type { AlertOptions, Tone } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';

const toneClasses: Record<Tone, string> = {
  accent: 'border-accent bg-surface text-fg',
  danger: 'border-danger bg-surface text-danger',
  neutral: 'border-line bg-surface text-fg',
};

export function Alert<M>(h: Html.H<M>, options: AlertOptions) {
  return h.div
    .attr('role', options.tone === 'danger' ? 'alert' : 'status')
    .class(
      'flex flex-col gap-1 rounded-surface border px-4 py-3 font-sans',
      toneClasses[options.tone ?? 'neutral'],
    )
    .children(
      h.p.class('text-label font-semibold').children(options.title),
      options.description === undefined
        ? false
        : h.p.class('text-body text-fg-muted').children(options.description),
    );
}
