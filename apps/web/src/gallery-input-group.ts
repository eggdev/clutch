import { Input } from '@repo/design-system/ui/web/input';
import { InputGroup } from '@repo/design-system/ui/web/input-group';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: { display: 'flex', width: 360, flexDirection: 'column', gap: 16 },
});
export function galleryInputGroup<M>(h: Html.H<M>) {
  return {
    'input-group': () =>
      h.div.class(stylex.props(layout.column).className).children(
        InputGroup(h, {
          prefix: 'https://',
          suffix: '.com',
          children: Input(h).attr('placeholder', 'mysite').attr('aria-label', 'Site'),
        }),
        InputGroup(h, {
          prefix: '$',
          children: Input(h).attr('placeholder', '0.00').attr('aria-label', 'Amount'),
        }),
        InputGroup(h, {
          suffix: 'kg',
          size: 'sm',
          children: Input(h, { size: 'sm' })
            .attr('placeholder', 'Weight')
            .attr('aria-label', 'Weight'),
        }),
        InputGroup(h, {
          prefix: '@',
          error: true,
          children: Input(h).attr('value', 'taken-name').attr('aria-label', 'Handle'),
        }),
        InputGroup(h, {
          prefix: 'ID',
          disabled: true,
          children: Input(h, { disabled: true })
            .attr('placeholder', 'Disabled')
            .attr('disabled', '')
            .attr('aria-label', 'Disabled'),
        }),
      ),
  };
}
