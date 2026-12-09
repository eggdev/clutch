import { Button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The states a Button takes after a press: a loading label, then the result of the write. */
export function buttonStates<M>(h: ThemedH<M>, press: M) {
  return [
    Button(h, {
      variant: 'outline',
      label: 'Save draft',
      loading: true,
      loadingLabel: 'Saving draft…',
    }).key('saving'),
    Button(h, {
      variant: 'outline',
      label: 'Save draft',
      status: 'success',
      successLabel: 'Draft saved',
    }).key('saved'),
    Button(h, {
      variant: 'outline',
      label: 'Save draft',
      status: 'error',
      errorLabel: 'Retry save',
      onPress: press,
    }).key('failed'),
  ];
}

/** The button page: every variant at every size, then the loading, disabled and result states. */
export function galleryButton<M>(h: ThemedH<M>, press: M) {
  return {
    button: () =>
      h.view.style({ gap: 16 }).children(
        ...(['primary', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const).map(
          (variant) =>
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
              .key(variant)
              .children(
                ...(['sm', 'default', 'lg'] as const).map((size) =>
                  Button(h, { variant, size, label: `${variant} ${size}`, onPress: press }).key(
                    size,
                  ),
                ),
                Button(h, { variant, size: 'icon', onPress: press, label: '+' }),
              ),
        ),
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
          .children(
            Button(h, { loading: true, label: 'Saving' }),
            Button(h, { disabled: true, label: 'Disabled' }),
            Button(h, { label: 'Custom width', onPress: press }),
            ...buttonStates(h, press),
          ),
      ),
  };
}
