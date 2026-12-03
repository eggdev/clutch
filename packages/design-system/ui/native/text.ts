import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const Text = <M>(h: ThemedH<M>) =>
  h.text.style({
    color: h.reads.theme.fg,
    fontFamily: nativeMetrics.fontFamily,
    fontSize: nativeMetrics.textBody,
    lineHeight: nativeMetrics.bodyLineHeight,
  });
