import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { BadgeOptions, Tone } from '@repo/design-system/ui/options';

export function Badge<M>(h: ThemedH<M>, options: BadgeOptions) {
  const colors = h.reads.theme;
  const tones: Record<Tone, { background: string; border: string; text: string }> = {
    accent: { background: colors.accent, border: colors.accent, text: colors.onAccent },
    danger: { background: colors.danger, border: colors.danger, text: colors.onAccent },
    neutral: { background: colors.surface, border: colors.line, text: colors.fgMuted },
  };
  const style = tones[options.tone ?? 'neutral'];
  return h.view
    .style({
      alignSelf: 'flex-start',
      borderRadius: nativeMetrics.radiusPill,
      borderWidth: 1,
      borderColor: style.border,
      backgroundColor: style.background,
      paddingHorizontal: nativeMetrics.spacing * 2.5,
      paddingVertical: nativeMetrics.spacing * 0.5,
    })
    .children(
      h.text
        .style({
          color: style.text,
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textCaption,
          lineHeight: nativeMetrics.captionLineHeight,
          fontWeight: '500',
        })
        .children(options.label),
    );
}
