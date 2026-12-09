import { Button } from '@repo/design-system/ui/web/button';
import type { Html } from 'effect/ui/html';

/** The states a Button takes after a press: a loading label, then the result of the write. */
export function buttonStates<M>(h: Html.H<M>, press: M) {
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
