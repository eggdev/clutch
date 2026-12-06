import { ActivityIndicator } from '@effect/ui-native/kit';
import { spinner } from '@repo/design-system/ui/native/styles/spinner';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SpinnerOptions } from '@repo/design-system/ui/options';
import { spinnerSize } from '@repo/design-system/ui/options';

export function Spinner<M>(h: ThemedH<M>, options: SpinnerOptions = {}) {
  const styles = spinner(h.reads.theme);
  const size = styles[spinnerSize(options)].view.width;
  return ActivityIndicator(h, { props: { size, color: h.reads.theme.fg, animating: true } })
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', options.label ?? 'Loading');
}
