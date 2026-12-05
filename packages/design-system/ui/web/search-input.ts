import type { SearchInputOptions } from '@repo/design-system/ui/field-options';
import { specialty } from '@repo/design-system/ui/styles/specialty-input';
import { Icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Search, X } from 'lucide';

export function SearchInput<M>(h: Html.H<M>, options: SearchInputOptions<M> = {}) {
  const { value, onInput, onClear, attrs, className } = options;
  const showClear = Boolean(value && onClear);
  const input = h.input
    .attrs(attrs ?? {})
    .class(
      stylex.props(specialty.input, specialty.search, showClear && specialty.suffix).className,
      className,
    )
    .on('input', ({ value: next }) => onInput?.(next));
  return h.div.class(stylex.props(specialty.relative).className).children(
    h.span
      .attr('aria-hidden', 'true')
      .class(stylex.props(specialty.adorn, specialty.left).className)
      .children(Icon(h, { icon: Search, size: 16 })),
    value === undefined ? input : input.value(value),
    showClear &&
      h.button
        .attrs({ type: 'button', 'aria-label': 'Clear search' })
        .class(stylex.props(specialty.adorn, specialty.right).className)
        .on('click', () => onClear?.())
        .children(Icon(h, { icon: X, size: 16 })),
  );
}
