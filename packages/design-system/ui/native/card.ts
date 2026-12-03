import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { CardOptions } from '@repo/design-system/ui/options';

export function Card<M>(h: ThemedH<M>, options?: CardOptions) {
  const colors = h.reads.theme;
  return h.view.style({
    gap: nativeMetrics.spacing * 3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: nativeMetrics.radiusSurface,
    backgroundColor: options?.raised ? colors.surfaceRaised : colors.surface,
    padding: nativeMetrics.spacing * 4,
  });
}
