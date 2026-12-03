import { ActivityIndicator } from '@effect/ui-native/kit';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SpinnerOptions } from '@repo/design-system/ui/options';

export function Spinner<M>(h: ThemedH<M>, options?: SpinnerOptions) {
  return ActivityIndicator(h, {
    props: { size: options?.size ?? 'small', color: h.reads.theme.accent, animating: true },
  }).prop('accessibilityLabel', options?.label ?? 'Loading');
}
