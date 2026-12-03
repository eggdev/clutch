import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { AlertOptions, Tone } from '@repo/design-system/ui/options';

export function Alert<M>(h: ThemedH<M>, options: AlertOptions) {
  const colors = h.reads.theme;
  const tones: Record<Tone, { border: string; title: string }> = {
    accent: { border: colors.accent, title: colors.fg },
    danger: { border: colors.danger, title: colors.danger },
    neutral: { border: colors.line, title: colors.fg },
  };
  const style = tones[options.tone ?? 'neutral'];
  return h.view
    .prop('accessibilityRole', 'alert')
    .style({
      gap: nativeMetrics.spacing,
      borderWidth: 1,
      borderColor: style.border,
      borderRadius: nativeMetrics.radiusSurface,
      backgroundColor: colors.surface,
      paddingHorizontal: nativeMetrics.spacing * 4,
      paddingVertical: nativeMetrics.spacing * 3,
    })
    .children(
      h.text
        .style({
          color: style.title,
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textLabel,
          fontWeight: '600',
        })
        .children(options.title),
      options.description === undefined
        ? false
        : Text(h).style({ color: colors.fgMuted }).children(options.description),
    );
}
