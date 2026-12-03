import type { SpinnerOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';

export function Spinner<M>(h: Html.H<M>, options?: SpinnerOptions) {
  return h.span
    .attr('role', 'status')
    .attr('aria-label', options?.label ?? 'Loading')
    .class(
      'inline-block animate-spin rounded-pill border-2 border-line border-t-accent',
      options?.size === 'large' ? 'h-8 w-8' : 'h-5 w-5',
    );
}
