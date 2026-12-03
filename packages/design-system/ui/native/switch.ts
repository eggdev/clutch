import { Switch as UiSwitch } from '@effect/ui-native/kit';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SwitchOptions } from '@repo/design-system/ui/options';

export function Switch<M>(h: ThemedH<M>, options: SwitchOptions<M>) {
  const colors = h.reads.theme;
  return h.view
    .style({
      minHeight: nativeMetrics.controlHeight,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: nativeMetrics.spacing * 3,
      opacity: options.disabled ? 0.5 : 1,
    })
    .children(
      Text(h).children(options.label),
      UiSwitch(h, {
        props: {
          checked: options.checked,
          disabled: options.disabled,
          thumbColor: colors.surface,
          trackColor: { false: colors.lineStrong, true: colors.accent },
          iosBackgroundColor: colors.lineStrong,
        },
        onToggle: ({ checked }) => options.onToggle(checked),
      }).prop('accessibilityLabel', options.label),
    );
}
