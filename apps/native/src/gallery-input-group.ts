import { Input } from '@repo/design-system/ui/native/input';
import { InputGroup } from '@repo/design-system/ui/native/input-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryInputGroup<M>(h: ThemedH<M>) {
  return {
    'input-group': () =>
      h.view.style({ gap: 16, width: 360 }).children(
        InputGroup(h, {
          prefix: 'https://',
          suffix: '.com',
          children: Input(h).prop('placeholder', 'mysite').prop('accessibilityLabel', 'Site'),
        }),
        InputGroup(h, {
          prefix: '$',
          children: Input(h).prop('placeholder', '0.00').prop('accessibilityLabel', 'Amount'),
        }),
        InputGroup(h, {
          suffix: 'kg',
          size: 'sm',
          children: Input(h, { size: 'sm' })
            .prop('placeholder', 'Weight')
            .prop('accessibilityLabel', 'Weight'),
        }),
        InputGroup(h, {
          prefix: '@',
          error: true,
          children: Input(h).prop('value', 'taken-name').prop('accessibilityLabel', 'Handle'),
        }),
        InputGroup(h, {
          prefix: 'ID',
          disabled: true,
          children: Input(h, { disabled: true })
            .prop('placeholder', 'Disabled')
            .prop('accessibilityLabel', 'Disabled'),
        }),
      ),
  };
}
