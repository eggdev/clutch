import type { BadgeOptions, Tone } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';

const toneClasses: Record<Tone, string> = {
  accent: 'border border-accent bg-accent text-on-accent',
  danger: 'border border-danger bg-danger text-on-accent',
  neutral: 'border border-line bg-surface text-fg-muted',
};

export function Badge<M>(h: Html.H<M>, options: BadgeOptions) {
  return h.span
    .class(
      'inline-flex items-center rounded-pill px-2.5 py-0.5 font-sans text-caption font-medium',
      toneClasses[options.tone ?? 'neutral'],
    )
    .children(options.label);
}
