import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TabsOptions } from '@repo/design-system/ui/options';

export function Tabs<M, R = never>(
  h: ThemedH<M>,
  options: TabsOptions<M, Native.NoTextInput<M, R>>,
) {
  const colors = h.reads.theme;
  const active = options.tabs.find((tab) => tab.value === options.value);
  return h.view.style({ gap: nativeMetrics.spacing * 4 }).children(
    h.view
      .prop('accessibilityRole', 'tablist')
      .style({
        flexDirection: 'row',
        gap: nativeMetrics.spacing,
        borderRadius: nativeMetrics.radiusSurface,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
        padding: nativeMetrics.spacing,
      })
      .children(
        ...options.tabs.map((tab) => {
          const selected = tab.value === options.value;
          return Pressable(h, {
            onPress: options.onSelect(tab.value),
            props: { disabled: tab.disabled, pressedStyle: { opacity: 0.85 } },
          })
            .key(tab.value)
            .prop('accessible', true)
            .prop('accessibilityRole', 'tab')
            .prop('accessibilityLabel', tab.label)
            .prop('accessibilityState', { selected, disabled: Boolean(tab.disabled) })
            .style({
              flex: 1,
              minHeight: nativeMetrics.controlHeight,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: nativeMetrics.radiusControl,
              backgroundColor: selected ? colors.accent : 'transparent',
              opacity: tab.disabled ? 0.5 : 1,
            })
            .children(
              h.text
                .style({
                  color: selected ? colors.onAccent : colors.fg,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  fontWeight: '600',
                })
                .children(tab.label),
            );
        }),
      ),
    active?.content,
  );
}
