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
      errorLabel: 'Not saved, retry',
      onPress: press,
    }).key('failed'),
  ];
}
