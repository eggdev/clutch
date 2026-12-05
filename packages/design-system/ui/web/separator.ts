import type { SeparatorOptions } from '@repo/design-system/ui/options';
import { separator } from '@repo/design-system/ui/styles/separator';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function Separator<M>(h: Html.H<M>, options: SeparatorOptions = {}) {
  const orientation = options.orientation ?? 'horizontal';
  const decorative = options.decorative ?? true;
  return h.div
    .attr('data-orientation', orientation)
    .attr('role', decorative ? 'none' : 'separator')
    .attr('aria-orientation', !decorative && orientation === 'vertical' ? orientation : undefined)
    .class(stylex.props(separator.base, separator[orientation]).className, options.className);
}
